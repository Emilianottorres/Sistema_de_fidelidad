-- ============================================================
-- SCHEMA COMPLETO - Sistema de Restaurante: Promociones y Lealtad
-- Ejecutar COMPLETO en Supabase > SQL Editor
-- ============================================================

-- ------------------------------------------------------------
-- 1. USUARIOS (login)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios_mock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correo TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('admin', 'cajero', 'cliente')),
  creado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------
-- 2. PROMOCIONES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS promocion (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('porcentaje', 'monto_fijo')),
  valor NUMERIC NOT NULL DEFAULT 0,
  fecha_inicio DATE NOT NULL DEFAULT CURRENT_DATE,
  fecha_fin DATE NOT NULL DEFAULT '2099-12-31',
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------
-- 3. CUPONES
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS cupon (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo TEXT NOT NULL UNIQUE,
  id_promocion UUID REFERENCES promocion(id) ON DELETE SET NULL,
  fecha_emision TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  limite_usos_por_usuario INTEGER NOT NULL DEFAULT 1
);

-- ------------------------------------------------------------
-- 4. PUNTOS DE FIDELIDAD
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS puntos_fidelidad (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id TEXT NOT NULL UNIQUE,
  puntos INTEGER NOT NULL DEFAULT 0,
  cupon_id UUID REFERENCES cupon(id) ON DELETE SET NULL,
  creado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ------------------------------------------------------------
-- 5. HISTORIAL DE PUNTOS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS historial_puntos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id TEXT NOT NULL,
  puntos_ganados INTEGER NOT NULL,
  concepto TEXT NOT NULL,
  fecha TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  compra_id UUID NULL
);

-- ------------------------------------------------------------
-- ÍNDICES
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_puntos_fidelidad_cliente ON puntos_fidelidad(cliente_id);
CREATE INDEX IF NOT EXISTS idx_historial_puntos_cliente ON historial_puntos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_historial_puntos_fecha ON historial_puntos(fecha);
CREATE INDEX IF NOT EXISTS idx_cupon_codigo ON cupon(codigo);
CREATE INDEX IF NOT EXISTS idx_promocion_activa ON promocion(activa);

-- ------------------------------------------------------------
-- DATOS INICIALES: USUARIOS DE PRUEBA
-- ------------------------------------------------------------
INSERT INTO usuarios_mock (correo, password, rol) VALUES
  ('admin@escom.mx', 'admin123', 'admin'),
  ('cajero@escom.mx', 'caja123', 'cajero'),
  ('cliente@gmail.com', 'cliente123', 'cliente')
ON CONFLICT (correo) DO UPDATE
  SET password = EXCLUDED.password,
      rol = EXCLUDED.rol;

-- ------------------------------------------------------------
-- DATOS INICIALES: PROMOCIONES Y CUPÓN DE BIENVENIDA
-- ------------------------------------------------------------
INSERT INTO promocion (nombre, tipo, valor, fecha_inicio, fecha_fin, activa)
VALUES ('Compensación por Retraso', 'porcentaje', 10, CURRENT_DATE, '2099-12-31', TRUE);

INSERT INTO promocion (nombre, tipo, valor, fecha_inicio, fecha_fin, activa)
VALUES ('Canje de Puntos', 'porcentaje', 20, CURRENT_DATE, '2099-12-31', TRUE);

-- ------------------------------------------------------------
-- PERMISOS PARA PRUEBAS LOCALES (desactiva RLS)
-- ------------------------------------------------------------
ALTER TABLE usuarios_mock     DISABLE ROW LEVEL SECURITY;
ALTER TABLE promocion         DISABLE ROW LEVEL SECURITY;
ALTER TABLE cupon             DISABLE ROW LEVEL SECURITY;
ALTER TABLE puntos_fidelidad  DISABLE ROW LEVEL SECURITY;
ALTER TABLE historial_puntos  DISABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------
-- VERIFICACIÓN
-- ------------------------------------------------------------
SELECT 'usuarios_mock' AS tabla, COUNT(*) AS filas FROM usuarios_mock
UNION ALL SELECT 'promocion', COUNT(*) FROM promocion
UNION ALL SELECT 'cupon', COUNT(*) FROM cupon
UNION ALL SELECT 'puntos_fidelidad', COUNT(*) FROM puntos_fidelidad
UNION ALL SELECT 'historial_puntos', COUNT(*) FROM historial_puntos;
