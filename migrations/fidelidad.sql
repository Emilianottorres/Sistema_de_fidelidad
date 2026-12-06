-- Sistema de Fidelidad - Tablas necesarias
-- Ejecutar en Supabase SQL Editor

-- Tabla para almacenar los puntos de fidelidad por cliente
CREATE TABLE IF NOT EXISTS puntos_fidelidad (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cliente_id TEXT NOT NULL UNIQUE,
  puntos INTEGER NOT NULL DEFAULT 0,
  cupon_id UUID NULL,
  creado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla para historial de acumulación de puntos
CREATE TABLE IF NOT EXISTS historial_puntos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cliente_id TEXT NOT NULL,
  puntos_ganados INTEGER NOT NULL,
  concepto TEXT NOT NULL,
  fecha TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  compra_id UUID NULL
);

-- Agregar triggers para actualizar timestamp
CREATE OR REPLACE FUNCTION atualizar_columna()
RETURNS TRIGGER AS $$
BEGIN
  NEW.actualizado_en = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers para puntos_fidelidad
DROP TRIGGER IF EXISTS atualizar_puntos_fidelidad ON puntos_fidelidad;
CREATE TRIGGER atualizar_puntos_fidelidad
BEFORE UPDATE ON puntos_fidelidad
FOR EACH ROW
EXECUTE FUNCTION atualizar_columna();

-- Índices para mejorar performance
CREATE INDEX IF NOT EXISTS idx_puntos_fidelidad_cliente ON puntos_fidelidad(cliente_id);
CREATE INDEX IF NOT EXISTS idx_historial_puntos_cliente ON historial_puntos(cliente_id);
CREATE INDEX IF NOT EXISTS idx_historial_puntos_fecha ON historial_puntos(fecha);
