<?php
// db.php
// Configuración de conexión a SQLite y creación automática de tablas

// Mostrar errores para depuración (puedes quitar estas líneas en producción)
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

/**
 * Retorna una instancia de PDO conectada a la base SQLite
 */
function getPDO(): PDO {
  try {
    // Verificar si SQLite está disponible
    if (!in_array('sqlite', PDO::getAvailableDrivers())) {
      throw new PDOException("SQLite no está habilitado en tu instalación de PHP.");
    }

    // Ruta completa del archivo de base de datos
    $dbPath = __DIR__ . '/data.db';

    // Crear (si no existe) y conectar
    $pdo = new PDO('sqlite:' . $dbPath);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    // Crear tabla de usuarios
    $pdo->exec("
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'student',  -- 'student' o 'admin'
        average REAL DEFAULT 0,
        status TEXT DEFAULT 'pendiente'  -- 'aprobado', 'reprobado', 'pendiente'
      );
    ");

    // Crear tabla de notas
    $pdo->exec("
      CREATE TABLE IF NOT EXISTS grades (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        subject TEXT NOT NULL,
        score REAL NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    ");

    // Índice para optimizar las consultas
    $pdo->exec("CREATE INDEX IF NOT EXISTS idx_user_id ON grades(user_id);");

    // Crear usuario admin por defecto si no existe
    $stmt = $pdo->prepare("SELECT COUNT(*) FROM users WHERE role = 'admin'");
    $stmt->execute();
    if ($stmt->fetchColumn() == 0) {
      $passwordHash = password_hash('pr123', PASSWORD_DEFAULT);
      $pdo->prepare("
        INSERT INTO users (name, email, password, role)
        VALUES ('Paula', 'paula@adminpr.com', ?, 'admin')
      ")->execute([$passwordHash]);
    }

    return $pdo;
  } catch (PDOException $e) {
    // En caso de error, responder con JSON legible
    http_response_code(500);
    echo json_encode([
      'error' => 'Error al conectar o crear la base de datos.',
      'detalle' => $e->getMessage()
    ]);
    exit;
  }
}

/**
 * Recalcula el promedio y estado (aprobado/reprobado) de un usuario
 */
function updateAverageAndStatus(PDO $pdo, int $user_id): void {
  $stmt = $pdo->prepare("SELECT AVG(score) AS avg FROM grades WHERE user_id = ?");
  $stmt->execute([$user_id]);
  $average = $stmt->fetchColumn() ?: 0;

  $status = ($average >= 3) ? 'aprobado' : 'reprobado';

  $pdo->prepare("
    UPDATE users
    SET average = ?, status = ?
    WHERE id = ?
  ")->execute([$average, $status, $user_id]);
}
