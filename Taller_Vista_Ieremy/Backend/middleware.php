<?php
require_once __DIR__ . '/vendor/autoload.php';
require_once __DIR__ . '/config/env.php';

use Firebase\JWT\JWT;
use Firebase\JWT\Key;

/**
 * Genera un token JWT usando la clave secreta
 */
function generateJWT(array $payload): string {
    $secret = getenv('JWT_SECRET') ?: 'clavePorDefecto123';
    $expire = time() + (int)(getenv('JWT_EXPIRE') ?: 3600);

    $tokenPayload = array_merge($payload, [
        'iat' => time(),
        'exp' => $expire
    ]);

    return JWT::encode($tokenPayload, $secret, 'HS256');
}

/**
 * Verifica un token JWT recibido desde el cliente
 */
function verifyToken(string $jwt): array {
    try {
        $secret = getenv('JWT_SECRET') ?: 'clavePorDefecto123';
        $decoded = JWT::decode($jwt, new Key($secret, 'HS256'));
        return (array) $decoded;
    } catch (Exception $e) {
        http_response_code(401);
        echo json_encode(['error' => 'Token inválido: ' . $e->getMessage()]);
        exit;
    }
}
