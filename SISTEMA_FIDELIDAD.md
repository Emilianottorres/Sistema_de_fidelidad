# Sistema de Fidelidad - Implementación

## Resumen

Se ha implementado un sistema de fidelidad que permite acumular puntos por compras y canjearlos por cupones de descuento.

## Funcionalidad

### Cómo funciona

1. **$100 comprados = 10 puntos**
   - Cada compra que registres en el cajero genera puntos automáticamente
2. **50 puntos = 20% de descuento**
   - Al alcanzar 50 puntos, se genera automáticamente un cupón de 20% de descuento
3. **Canje instantáneo**
   - El cliente puede canjear sus puntos desde su panel

## Archivos modificados

### 1. API de Fidelidad
**Ubicación:** `app/api/fidelidad/route.ts`

Endpoint POST que recibe:
```json
{
  "cliente_id": "ID_DEL_CLIENTE",
  "monto": 150,
  "concepto": "Compra en punto de venta"
}
```

Respuesta:
```json
{
  "ok": true,
  "puntos_ganados": 15,
  "puntos_actuales": 45,
  "cupon_automatico": null
}
```

Si puntos_actuales >= 50, incluye:
```json
{
  "cupon_automatico": {
    "id": "...",
    "codigo": "PUNTOS-ABC123",
    "tipo": "porcentaje",
    "valor": 20
  }
}
```

### 2. Vista del Cajero (`app/cajero/page.tsx`)
- Agregado campo para ID de cliente
- Cuando se cobra una orden, se registra la compra y los puntos
- Mensaje con puntos ganados y cupón si se generó

### 3. Vista del Cliente (`app/cliente/page.tsx`)
- Banner de fidelidad en la parte superior
- Muestra puntos actuales con barra de progreso
- Botón para canjear puntos (aparece al llegar a 50)
- Campo para introducir ID de cliente

## Tablas de Supabase necesarias

Ejecuta este SQL en tu panel de Supabase > SQL Editor:

```sql
-- Tabla puntos_fidelidad (ya existe, pero si no crea)
CREATE TABLE IF NOT EXISTS puntos_fidelidad (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cliente_id TEXT NOT NULL UNIQUE,
  puntos INTEGER NOT NULL DEFAULT 0,
  cupon_id UUID NULL,
  creado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla historial_puntos
CREATE TABLE IF NOT EXISTS historial_puntos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cliente_id TEXT NOT NULL,
  puntos_ganados INTEGER NOT NULL,
  concepto TEXT NOT NULL,
  fecha TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  compra_id UUID NULL
);

-- Índices
CREATE INDEX IF NOT EXISTS idx_puntos_fidelidad_cliente ON puntos_fidelidad(cliente_id);
CREATE INDEX IF NOT EXISTS idx_historial_puntos_cliente ON historial_puntos(cliente_id);
```

## Variables de entorno necesarias

Asegúrate de tener estas variables en tu `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=tu-url-de-supabase
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-clave-anon
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key
```

**Nota:** `SUPABASE_SERVICE_ROLE_KEY` es necesaria para operaciones del servidor.

## Pasos para probar

1. Ejecuta el SQL de las tablas en Supabase
2. Inicia el servidor: `npm run dev`
3. En el cajero, ingresa un ID de cliente al cobrar
4. En la vista cliente, ingresa el mismo ID
5. Completa compras y observa los puntos acumularse
6. Llega a 50 puntos y canjea el cupón

## Flujo de usuario

**Cajero:**
1. Agrega items al carrito
2. Ingresa ID del cliente en el campo correspondiente
3. Al cobrar, se registran los puntos automáticamente

**Cliente:**
1. Ingresa su ID de cliente
2. Ve sus puntos actuales y el progreso
3. Al llegar a 50 puntos, puede canjear por cupón
4. El cupón aparece en "Mis Cupones"

## Configuración adicional

Para personalizar los valores:
- Edita `app/api/fidelidad/route.ts` - línea `monto / 100 * 10` para cambiar la tasa
- Edita `app/api/fidelidad/route.ts` - línea `valor: 20` para cambiar el descuento
