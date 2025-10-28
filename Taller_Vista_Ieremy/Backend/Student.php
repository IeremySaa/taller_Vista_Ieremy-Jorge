<?php
require_once __DIR__ . '/db.php';

class User {
  // Listar todos los estudiantes (solo admin)
  public static function all() {
    $pdo = getPDO();
    $stmt = $pdo->prepare("SELECT id, name, email, average, status, role FROM users WHERE role = 'student'");
    $stmt->execute();
    return $stmt->fetchAll();
  }

  // Buscar usuario por ID (role-based: propio o admin)
  public static function find($id, $currentUser = null) {
    $pdo = getPDO();
    $stmt = $pdo->prepare("SELECT id, name, email, average, status, role FROM users WHERE id = ?");
    $stmt->execute([$id]);
    $user = $stmt->fetch();
    if ($currentUser && $currentUser['role'] !== 'admin' && $currentUser['id'] != $id) {
      throw new Exception("No autorizado para ver este usuario");
    }
    return $user;
  }

  // Crear nuevo estudiante (solo admin)
  public static function create($data) {
    $pdo = getPDO();
    $pdo->beginTransaction();
    try {
      $stmt = $pdo->prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'student')");
      $stmt->execute([trim($data['name']), trim($data['email']), password_hash($data['password'] ?? '1234', PASSWORD_DEFAULT)]);
      $id = $pdo->lastInsertId();
      $pdo->commit();
      return self::find($id);
    } catch (Throwable $e) {
      $pdo->rollBack();
      throw new Exception("Error creando usuario: " . $e->getMessage());
    }
  }

  // Actualizar usuario (solo admin)
  public static function update($id, $data) {
    $pdo = getPDO();
    $pdo->beginTransaction();
    try {
      $stmt = $pdo->prepare("UPDATE users SET name = ?, email = ? WHERE id = ?");
      $stmt->execute([trim($data['name']), trim($data['email']), $id]);
      $pdo->commit();
      return self::find($id);
    } catch (Throwable $e) {
      $pdo->rollBack();
      throw new Exception("Error actualizando usuario: " . $e->getMessage());
    }
  }

  // Eliminar usuario (solo admin)
  public static function delete($id) {
    $pdo = getPDO();
    $stmt = $pdo->prepare("DELETE FROM users WHERE id = ? AND role = 'student'");
    $stmt->execute([$id]);
    return $stmt->rowCount() > 0;
  }

  // Batch delete usuarios (solo admin)
  public static function deleteBatch($ids) {
    $pdo = getPDO();
    $pdo->beginTransaction();
    try {
      $stmt = $pdo->prepare("DELETE FROM users WHERE id = ? AND role = 'student'");
      foreach ($ids as $id) {
        $stmt->execute([$id]);
      }
      $pdo->commit();
      return ['success' => true, 'deleted' => count($ids)];
    } catch (Throwable $e) {
      $pdo->rollBack();
      return ['success' => false, 'error' => $e->getMessage()];
    }
  }

  // Buscar estudiantes por rango de promedio
  public static function searchByAverage($min, $max) {
    $pdo = getPDO();
    $stmt = $pdo->prepare("SELECT id, name, email, average, status FROM users WHERE average BETWEEN ? AND ? AND role = 'student'");
    $stmt->execute([floatval($min), floatval($max)]);
    return $stmt->fetchAll();
  }

  // Obtener notas de un usuario (role-based)
  public static function getGrades($user_id, $currentUser) {
    if ($currentUser['role'] !== 'admin' && $currentUser['id'] != $user_id) {
      throw new Exception("No autorizado para ver estas notas");
    }
    $pdo = getPDO();
    $stmt = $pdo->prepare("SELECT id, subject, score FROM grades WHERE user_id = ?");
    $stmt->execute([$user_id]);
    return $stmt->fetchAll();
  }

  // Agregar nota (solo admin)
  public static function addGrade($user_id, $data) {
    $pdo = getPDO();
    $pdo->beginTransaction();
    try {
      $stmt = $pdo->prepare("INSERT INTO grades (user_id, subject, score) VALUES (?, ?, ?)");
      $stmt->execute([$user_id, trim($data['subject']), floatval($data['score'])]);
      updateAverageAndStatus($pdo, $user_id);
      $pdo->commit();
      return ['id' => $pdo->lastInsertId(), 'subject' => $data['subject'], 'score' => $data['score']];
    } catch (Throwable $e) {
      $pdo->rollBack();
      throw new Exception("Error agregando nota: " . $e->getMessage());
    }
  }

  // Actualizar nota (solo admin)
public static function updateGrade($grade_id, $user_id, $data) {
  $pdo = getPDO();
  $pdo->beginTransaction();
  try {
    $stmt = $pdo->prepare("UPDATE grades SET subject = ?, score = ? WHERE id = ? AND user_id = ?");
    $stmt->execute([
      trim($data['subject']),
      floatval($data['score']),
      $grade_id,
      $user_id
    ]);

    // Recalcular promedio y estado del estudiante
    updateAverageAndStatus($pdo, $user_id);

    $pdo->commit();
    return true;
  } catch (Throwable $e) {
    $pdo->rollBack();
    throw new Exception("Error actualizando nota: " . $e->getMessage());
  }
}


  // Eliminar nota (solo admin)
  public static function deleteGrade($grade_id, $user_id) {
    $pdo = getPDO();
    $pdo->beginTransaction();
    try {
      $stmt = $pdo->prepare("DELETE FROM grades WHERE id = ? AND user_id = ?");
      $stmt->execute([$grade_id, $user_id]);
      updateAverageAndStatus($pdo, $user_id);
      $pdo->commit();
      return true;
    } catch (Throwable $e) {
      $pdo->rollBack();
      throw new Exception("Error eliminando nota: " . $e->getMessage());
    }
  }
}
?>