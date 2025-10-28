<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once __DIR__ . '/Student.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/middleware.php';

$method = $_SERVER['REQUEST_METHOD'];
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

/**
 * Middleware para proteger rutas
 */
function requireAuth($role = null): array {
    $headers = getallheaders();
    if (!isset($headers['Authorization'])) {
        http_response_code(401);
        echo json_encode(['error' => 'Token no proporcionado']);
        exit;
    }

    $token = str_replace('Bearer ', '', $headers['Authorization']);
    try {
        $payload = verifyToken($token);
        if (!$payload) {
            http_response_code(401);
            echo json_encode(['error' => 'Token inválido o expirado']);
            exit;
        }

        // Verificar rol si se requiere
        if ($role && (!isset($payload['role']) || $payload['role'] !== $role)) {
            http_response_code(403);
            echo json_encode(['error' => 'No autorizado']);
            exit;
        }

        return $payload; // Devuelve los datos del usuario autenticado
    } catch (Exception $e) {
        http_response_code(401);
        echo json_encode(['error' => 'Error en autenticación: ' . $e->getMessage()]);
        exit;
    }
}

try {
    // LOGIN
    if ($method === 'POST' && $path === '/api/login') {
        $input = json_decode(file_get_contents('php://input'), true);
        $email = trim($input['email'] ?? '');
        $password = trim($input['password'] ?? '');

        $pdo = getPDO();
        $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ?");
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password'])) {
            http_response_code(401);
            echo json_encode(['error' => 'Credenciales inválidas']);
            exit;
        }

        $token = generateJWT([
            'id' => $user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'role' => $user['role']
        ]);

        echo json_encode([
            'success' => true,
            'token' => $token,
            'user' => [
                'id' => $user['id'],
                'name' => $user['name'],
                'email' => $user['email'],
                'role' => $user['role'],
                'average' => $user['average'],
                'status' => $user['status']
            ]
        ]);
    }

    // PERFIL (propio)
    elseif ($method === 'GET' && $path === '/api/profile') {
        $user = requireAuth();
        echo json_encode(User::find($user['id'], $user));
    }

    // LISTAR ESTUDIANTES (admin)
    elseif ($method === 'GET' && $path === '/api/users') {
        requireAuth('admin');
        echo json_encode(User::all());
    }

    // BUSCAR ESTUDIANTES POR RANGO DE PROMEDIO (admin)
    elseif ($method === 'GET' && $path === '/api/users/search') {
        requireAuth('admin');
        $min = $_GET['min'] ?? 0;
        $max = $_GET['max'] ?? 5;
        echo json_encode(User::searchByAverage($min, $max));
    }

    // OBTENER USUARIO POR ID (role-based)
    elseif ($method === 'GET' && preg_match('#^/api/users/(\d+)$#', $path, $m)) {
        $currentUser = requireAuth();
        $id = (int)$m[1];
        $found = User::find($id, $currentUser);
        if (!$found) {
            http_response_code(404);
            echo json_encode(['error' => 'No encontrado']);
        } else {
            echo json_encode($found);
        }
    }

    // CREAR ESTUDIANTE (admin)
    elseif ($method === 'POST' && $path === '/api/users') {
        requireAuth('admin');
        $input = json_decode(file_get_contents('php://input'), true);
        $created = User::create($input);
        http_response_code(201);
        echo json_encode($created);
    }

    // ACTUALIZAR USUARIO (admin)
    elseif ($method === 'PUT' && preg_match('#^/api/users/(\d+)$#', $path, $m)) {
        requireAuth('admin');
        $id = (int)$m[1];
        $input = json_decode(file_get_contents('php://input'), true);
        $updated = User::update($id, $input);
        if (!$updated) {
            http_response_code(404);
            echo json_encode(['error' => 'No encontrado']);
        } else {
            echo json_encode($updated);
        }
    }

    // ELIMINAR USUARIO (admin)
    elseif ($method === 'DELETE' && preg_match('#^/api/users/(\d+)$#', $path, $m)) {
        requireAuth('admin');
        $id = (int)$m[1];
        $deleted = User::delete($id);
        if (!$deleted) {
            http_response_code(404);
            echo json_encode(['error' => 'No encontrado']);
        } else {
            http_response_code(204);
        }
    }

    // BATCH DELETE USUARIOS (admin)
    elseif ($method === 'DELETE' && $path === '/api/users/batch') {
        requireAuth('admin');
        $input = json_decode(file_get_contents('php://input'), true);
        $ids = $input['ids'] ?? [];
        echo json_encode(User::deleteBatch($ids));
    }

    // OBTENER NOTAS DE USUARIO (role-based)
    elseif ($method === 'GET' && preg_match('#^/api/users/(\d+)/grades$#', $path, $m)) {
        $currentUser = requireAuth();
        $user_id = (int)$m[1];
        echo json_encode(User::getGrades($user_id, $currentUser));
    }

    // AGREGAR NOTA A USUARIO (admin)
    elseif ($method === 'POST' && preg_match('#^/api/users/(\d+)/grades$#', $path, $m)) {
        requireAuth('admin');
        $user_id = (int)$m[1];
        $input = json_decode(file_get_contents('php://input'), true);
        if (!isset($input['subject']) || !isset($input['score'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Faltan subject o score']);
            exit;
        }
        $added = User::addGrade($user_id, $input);
        http_response_code(201);
        echo json_encode($added);
    }

   // ACTUALIZAR NOTA (solo admin)
elseif ($method === 'PUT' && preg_match('#^/api/grades/(\d+)$#', $path, $m)) {
    requireAuth('admin');
    $grade_id = (int)$m[1];
    $input = json_decode(file_get_contents('php://input'), true);

    $user_id = $input['user_id'] ?? 0;
    $subject = $input['subject'] ?? null;
    $score = $input['score'] ?? null;

    if (!$user_id || !$subject || $score === null) {
        http_response_code(400);
        echo json_encode(['error' => 'Faltan user_id, subject o score']);
        exit;
    }

    try {
        if (User::updateGrade($grade_id, $user_id, $input)) {

            echo json_encode(['success' => true]);
        } else {
            http_response_code(404);
            echo json_encode(['error' => 'No encontrado']);
        }
    } catch (Exception $e) {
        http_response_code(500);
        echo json_encode(['error' => $e->getMessage()]);
    }
}


    // ELIMINAR NOTA (admin)
    elseif ($method === 'DELETE' && preg_match('#^/api/grades/(\d+)$#', $path, $m)) {
        requireAuth('admin');
        $grade_id = (int)$m[1];
        $input = json_decode(file_get_contents('php://input'), true);
        $user_id = $input['user_id'] ?? 0;
        if (!$user_id) {
            http_response_code(400);
            echo json_encode(['error' => 'Falta user_id']);
            exit;
        }
        if (User::deleteGrade($grade_id, $user_id)) {
            http_response_code(204);
        } else {
            http_response_code(404);
            echo json_encode(['error' => 'No encontrado']);
        }
    }

    // RUTA NO ENCONTRADA
    else {
        http_response_code(404);
        echo json_encode(['error' => 'Ruta no encontrada']);
    }

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Error interno', 'detail' => $e->getMessage()]);
}
?>