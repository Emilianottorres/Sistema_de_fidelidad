import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Service role key para operaciones del servidor
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// POST /api/fidelidad/registrar
// Body: { cliente_id, monto, concepto }
// Suma puntos (monto / 100 * 10 = puntos ganados)
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { cliente_id, monto, concepto } = body;

    if (!cliente_id || !monto || !concepto) {
      return NextResponse.json({ error: "Faltan campos requeridos" }, { status: 400 });
    }

    // Calcular puntos ganados: $100 = 10 puntos
    const puntosGanados = Math.floor((Number(monto) / 100) * 10);

    // Insertar en historial
    const { error: historialError } = await supabase.from("historial_puntos").insert([
      {
        cliente_id,
        puntos_ganados: puntosGanados,
        concepto,
        fecha: new Date().toISOString(),
      },
    ]);

    if (historialError) throw historialError;

    // Buscar registro de puntos fidelidad
    const { data: datosActuales, error: fetchError } = await supabase
      .from("puntos_fidelidad")
      .select("puntos")
      .eq("cliente_id", cliente_id)
      .maybeSingle(); // Usamos maybeSingle para que no de error si no existe

    let nuevosPuntos = puntosGanados;
    if (!datosActuales) {
      // No existe, crear nuevo
      const { error: insertError } = await supabase.from("puntos_fidelidad").insert([
        { cliente_id, puntos: puntosGanados },
      ]);
      if (insertError) throw insertError;
    } else {
      // Existe, actualizar
      nuevosPuntos = (datosActuales.puntos || 0) + puntosGanados;
      const { error: updateError } = await supabase
        .from("puntos_fidelidad")
        .update({ puntos: nuevosPuntos })
        .eq("cliente_id", cliente_id);
      if (updateError) throw updateError;
    }

    // Verificar si puede generar cupón automático
    let cuponCreado = null;
    if (nuevosPuntos >= 50) {
      // Buscar promoción "Canje de Puntos" o crearla si no existe
      const { data: promoCanjeo, error: promoBusquedaError } = await supabase
        .from("promocion")
        .select("id")
        .eq("nombre", "Canje de Puntos")
        .eq("activa", true)
        .single();

      let idPromocion = promoCanjeo?.id;

      // Si no existe la promoción de canje, crear
      if (!promoCanjeo && !promoBusquedaError) {
        const { data: nuevaPromo, error: creaPromoError } = await supabase
          .from("promocion")
          .insert([
            {
              nombre: "Canje de Puntos",
              tipo: "porcentaje",
              valor: 20,
              fecha_inicio: new Date().toISOString().split("T")[0],
              fecha_fin: "2099-12-31",
              activa: true,
            },
          ])
          .select("id")
          .single();

        if (creaPromoError) throw creaPromoError;
        idPromocion = nuevaPromo.id;
      }

      // Crear cupón
      const codigo = `PUNTOS-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const { data: nuevoCupon, error: cuponError } = await supabase
        .from("cupon")
        .insert([
          {
            codigo,
            id_promocion: idPromocion,
            limite_usos_por_usuario: 1,
          },
        ])
        .select()
        .single();

      if (cuponError) throw cuponError;

      // Vincular cupón al cliente y resetear puntos
      await supabase
        .from("puntos_fidelidad")
        .update({ puntos: 0, cupon_id: nuevoCupon.id })
        .eq("cliente_id", cliente_id);

      cuponCreado = {
        id: nuevoCupon.id,
        codigo: nuevoCupon.codigo,
        tipo: "porcentaje",
        valor: 20,
      };
    }

    // Obtener puntos actualizados del cliente
    const { data: datosCliente } = await supabase
      .from("puntos_fidelidad")
      .select("puntos, cupon_id")
      .eq("cliente_id", cliente_id)
      .single();

    return NextResponse.json({
      ok: true,
      puntos_ganados: puntosGanados,
      puntos_actuales: nuevosPuntos,
      cupon_automatico: cuponCreado,
    });
  } catch (error) {
    console.error("Error en fidelidad:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

// GET /api/fidelidad/[cliente_id]
// Obtener estado actual de puntos
export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const clienteId = url.searchParams.get("cliente_id");

    if (!clienteId) {
      return NextResponse.json({ error: "cliente_id requerido" }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("puntos_fidelidad")
      .select("puntos, cupon_id")
      .eq("cliente_id", clienteId)
      .single();

    if (error && error.code === "PGRST116") {
      return NextResponse.json({ puntos: 0, cupon: null });
    }

    if (error) throw error;

    // Verificar cupón vigente
    let cuponInfo = null;
    if (data.cupon_id) {
      const { data: cupon, error: cuponError } = await supabase
        .from("cupon")
        .select("codigo, promocion(id, nombre, tipo, valor)")
        .eq("id", data.cupon_id)
        .single();

      if (!cuponError && cupon) {
        cuponInfo = {
          codigo: cupon.codigo,
          tipo: cupon.promocion.tipo,
          valor: cupon.promocion.valor,
        };
      }
    }

    return NextResponse.json({
      puntos: data.puntos || 0,
      cupon: cuponInfo,
    });
  } catch (error) {
    console.error("Error al obtener puntos:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
