"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Clock, Ticket, Trash2, LogOut, AlertTriangle, Award, TrendingUp, TicketPercent, Share2, Star } from "lucide-react";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

type Cupon = {
  id: string;
  codigo: string;
  fecha_emision: string;
  promocion: {
    nombre: string;
    tipo: string;
    valor: number;
  };
};

type EstadoFidelidad = {
  puntos: number;
  cupon: { codigo: string; tipo: string; valor: number } | null;
};

export default function ClientePage() {
  const router = useRouter();
  const [cupones, setCupones] = useState<Cupon[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensajeAdvertencia, setMensajeAdvertencia] = useState("");
  const [correoCliente, setCorreoCliente] = useState("");
  const [clienteId, setClienteId] = useState<string>("");
  const [estadoFidelidad, setEstadoFidelidad] = useState<EstadoFidelidad>({ puntos: 0, cupon: null });
  const [cargandoFidelidad, setCargandoFidelidad] = useState(false);

  // Cargar fidelidad del cliente usando la API
  const cargarFidelidad = async (id: string) => {
    if (!id) return;
    setCargandoFidelidad(true);

    try {
      const response = await fetch(`/api/fidelidad?cliente_id=${encodeURIComponent(id)}`);
      const data = await response.json();

      if (response.ok) {
        setEstadoFidelidad({ puntos: data.puntos || 0, cupon: data.cupon });
      }
    } catch (e) {
      console.error("Error al cargar fidelidad:", e);
    }
    setCargandoFidelidad(false);
  };

  const generarNuevoId = () => {
    const nuevoId = "CLI-" + Math.random().toString(36).substring(2, 9).toUpperCase();
    setClienteId(nuevoId);
    cargarFidelidad(nuevoId);
  };

  // 1. LEER CUPONES DEL CLIENTE ACTUAL
  const cargarCupones = async (silencioso = false) => {
    if (!clienteId) return;

    if (!silencioso) setCargando(true);

    // Obtener IDs de cupones asociados al cliente
    const { data: fidelidad, error: fError } = await supabase
      .from("puntos_fidelidad")
      .select("cupon_id")
      .eq("cliente_id", clienteId);

    if (fError || !fidelidad) {
      if (!silencioso) setCargando(false);
      return;
    }

    const cuponIds = fidelidad.filter(f => f.cupon_id).map(f => f.cupon_id);

    if (cuponIds.length === 0) {
      setCupones([]);
      if (!silencioso) setCargando(false);
      return;
    }

    const { data, error } = await supabase
      .from("cupon")
      .select("id, codigo, fecha_emision, promocion(nombre, tipo, valor)")
      .in("id", cuponIds)
      .order("fecha_emision", { ascending: false });

    if (!error && data) {
      setCupones(data);
    }
    if (!silencioso) setCargando(false);
  };

  useEffect(() => {
    // Obtener sesión
    const sesion = localStorage.getItem("usuario_sesion");
    if (!sesion) {
      router.push("/");
      return;
    }
    const usuario = JSON.parse(sesion);
    setClienteId(usuario.email);

    cargarCupones();
    // BLOQUE NUEVO: Escucha cambios en tiempo real en la tabla "cupon" (Supabase Realtime)
    const canalCupones = supabase
      .channel("cambios-cupones-cliente")
      .on(
        "postgres_changes",
       { event: "*", schema: "public", table: "cupon" },
        () => {
          cargarCupones(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canalCupones);
    };
  }, []);

  // Cargar fidelidad y cupones cuando cambia el clienteId
  useEffect(() => {
    if (!clienteId) return;
    cargarFidelidad(clienteId);
    cargarCupones();
  }, [clienteId]);

  // Canjear puntos por cupón
  const canjearPuntos = async () => {
    if (estadoFidelidad.puntos < 50 || !clienteId) return;

    try {
      // 1. Buscar o crear la promoción de "Canje de Puntos" (20%)
      let { data: promo, error: pError } = await supabase
        .from("promocion")
        .select("id")
        .eq("nombre", "Canje de Puntos")
        .single();

      let promoId = promo?.id;

      if (!promoId) {
        const { data: newPromo, error: npError } = await supabase
          .from("promocion")
          .insert([{ nombre: "Canje de Puntos", tipo: "porcentaje", valor: 20, activa: true }])
          .select("id")
          .single();
        if (npError) throw npError;
        promoId = newPromo.id;
      }

      // 2. Crear el cupón
      const codigo = `CANJEA-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const { data: cupon, error: cError } = await supabase
        .from("cupon")
        .insert([{
          codigo,
          id_promocion: promoId,
          limite_usos_por_usuario: 1
        }])
        .select("id")
        .single();

      if (cError) throw cError;

      // 3. Vincular cupón al perfil de fidelidad y resetear puntos
      const { error: fError } = await supabase
        .from("puntos_fidelidad")
        .update({ puntos: 0, cupon_id: cupon.id })
        .eq("cliente_id", clienteId);

      if (fError) throw fError;

      // 4. Actualizar estado local y recargar cupones
      setEstadoFidelidad({
        puntos: 0,
        cupon: { codigo, tipo: "porcentaje", valor: 20 },
      });
      cargarCupones(true);
      alert("¡Cupón canjeado con éxito! Ya puedes verlo en tu lista.");

    } catch (err: any) {
      console.error("Error al canjear:", err);
      alert("Hubo un problema al generar el cupón: " + err.message);
    }
  };

  // 2. CREAR CUPÓN (Validando el panel del administrador)
  const generarCuponRetraso = async () => {
    setMensajeAdvertencia("");

    const { data: promoActiva, error: promoError } = await supabase
      .from("promocion")
      .select("id, nombre, tipo, valor")
      .eq("activa", true)
      .limit(1)
      .single();

    if (promoError || !promoActiva) {
      setMensajeAdvertencia("Aviso: El administrador ha desactivado todas las campañas. No es posible generar compensaciones en este momento.");
      return;
    }

    const codigoUnico = `RETRASO-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const { error } = await supabase.from("cupon").insert([
      {
        codigo: codigoUnico,
        id_promocion: promoActiva.id,
        limite_usos_por_usuario: 1
      }
    ]);

    if (!error) {
      if (correoCliente.trim() !== "") {
        const textoDescuento =
          promoActiva.tipo === "porcentaje"
            ? `${promoActiva.valor}% de descuento`
            : `$${promoActiva.valor} MXN de descuento`;

        await fetch("/api/enviar-cupon", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            correo: correoCliente.trim(),
            codigo: codigoUnico,
            nombrePromo: promoActiva.name || "Compensación por Retraso",
            descuento: textoDescuento,
          }),
        });
      }

      cargarCupones(true);
    }
  };

  const eliminarCupon = async (id: string) => {
    const { error } = await supabase.from("cupon").delete().eq("id", id);
    if (!error) cargarCupones(true);
  };

  // Calcular progreso hacia 50 puntos
  const progresoPuntos = Math.min(100, (estadoFidelidad.puntos / 50) * 100);
  const puntosFaltantes = 50 - estadoFidelidad.puntos;

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      <header className="bg-stone-900 text-white px-6 py-4 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <Star className="h-6 w-6 text-fuchsia-400" />
          <h1 className="text-xl font-bold tracking-wide">
            Programa de Lealtad <span className="text-stone-400 text-sm font-normal ml-2">| Vista de Cliente</span>
          </h1>
        </div>
        <button onClick={() => router.push("/")} className="flex items-center gap-2 text-sm text-stone-300 hover:text-white transition">
          <LogOut className="h-4 w-4" /> Cerrar Sesión
        </button>
      </header>

      {/* Banner de Fidelidad */}
      <section className="bg-gradient-to-r from-fuchsia-600 to-fuchsia-700 text-white px-6 py-6 shadow-lg">
        <div className="max-w-5xl w-full mx-auto">
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-5 border border-white/20">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 bg-white/20 rounded-full flex items-center justify-center">
                  <Award className="h-7 w-7 text-fuchsia-200" />
                </div>
                <div>
                  <p className="text-sm text-fuchsia-200">Puntos Acumulados</p>
                  <p className="text-2xl font-bold text-white">
                    {estadoFidelidad.puntos < 50 ? estadoFidelidad.puntos : 50} / 50 puntos
                  </p>
                </div>
              </div>

              {/* Barra de progreso */}
              <div className="w-full max-w-md">
                <div className="bg-white/20 h-3 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-400 h-full transition-all duration-300"
                    style={{ width: `${progresoPuntos}%` }}
                  />
                </div>
                <p className="text-xs text-fuchsia-200 mt-1 text-center">
                  {estadoFidelidad.puntos < 50
                    ? `${puntosFaltantes} puntos para canjear tu 20% de descuento`
                    : "¡Cupón listo para canjear!"}
                </p>
              </div>
            </div>

            {/* Botón de canje */}
            <div className="mt-4 flex justify-end">
              {estadoFidelidad.puntos >= 50 && estadoFidelidad.cupon && (
                <div className="bg-emerald-500/20 border border-emerald-400/30 rounded-xl p-3 px-5 text-sm">
                  <span className="font-medium">✓ Tienes cupón listo!</span>
                  <span className="ml-3 text-fuchsia-200">Código: <span className="font-bold text-white">{estadoFidelidad.cupon.codigo}</span></span>
                </div>
              )}
              {estadoFidelidad.puntos >= 50 && !estadoFidelidad.cupon && (
                <button
                  onClick={canjearPuntos}
                  className="bg-emerald-500 hover:bg-emerald-600 text-white font-semibold px-5 py-2.5 rounded-xl transition shadow-md inline-flex items-center gap-2"
                >
                  <TicketPercent className="h-4 w-4" />
                  Canjear 50 pts → 20% descuento
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Panel de acciones y cupones */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-6 flex flex-col md:flex-row gap-8 mt-8">

        {/* Panel Izquierdo */}
        <div className="w-full md:w-1/3">
          {/* Identificación por Correo */}
          <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-5 mb-5">
            <h3 className="text-lg font-bold text-stone-900 mb-1">Mi Perfil</h3>
            <p className="text-sm font-semibold text-fuchsia-800 bg-fuchsia-50 px-3 py-2 rounded-xl border border-fuchsia-100 truncate">
              {clienteId || "Cargando..."}
            </p>
            <p className="text-xs text-stone-400 mt-2">Sesión iniciada con este correo</p>
          </div>

          {/* Panel de retraso */}
          <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-8 text-center flex flex-col items-center">
            <div className="h-16 w-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-4">
              <Clock className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold text-stone-900 mb-2">Simular Retraso</h2>
            <p className="text-sm text-stone-500 mb-6">
              Presiona aquí para simular que un repartidor tardó más de 15 minutos.
            </p>

            <div className="w-full mb-4 text-left">
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Correo para recibir el cupón (opcional)
              </label>
              <input
                type="email"
                value={correoCliente}
                onChange={(e) => setCorreoCliente(e.target.value)}
                placeholder="tu_correo@gmail.com"
                className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            {mensajeAdvertencia && (
              <div className="mb-4 bg-amber-50 text-amber-800 p-3 rounded-lg flex items-start gap-2 text-left text-sm border border-amber-200">
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>{mensajeAdvertencia}</span>
              </div>
            )}

            <button
              onClick={generarCuponRetraso}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl transition shadow-md active:scale-95"
            >
              Generar cupón de disculpa
            </button>
          </div>
        </div>

        {/* Panel Derecho */}
        <div className="w-full md:w-2/3">
          <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden">
            <div className="p-6 border-b border-stone-100 bg-stone-50 flex items-center gap-2">
              <Ticket className="h-5 w-5 text-stone-600" />
              <h2 className="text-lg font-bold text-stone-800">Mis Cupones Disponibles</h2>
            </div>

            <div className="p-6 space-y-4">
              {/* CUPÓN RECIÉN GANADO POR FIDELIDAD */}
              {estadoFidelidad.cupon && (
                <div className="border-2 border-emerald-500 bg-emerald-100/60 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                  <div className="flex-1">
                    <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1 block">
                      ¡Cupón de Fidelidad Ganado! 🎉
                    </span>
                    <p className="text-stone-800 text-sm font-medium">
                      ¡Has alcanzado la meta de lealtad! Tienes un beneficio de{" "}
                      <strong className="text-emerald-700">{estadoFidelidad.cupon.valor}%</strong>{" "}
                      de descuento para tu próxima compra.
                    </p>
                    <div className="mt-3 inline-block bg-white border-2 border-dashed border-emerald-400 px-4 py-2 rounded-lg font-mono text-lg font-bold text-emerald-800 tracking-widest">
                      {estadoFidelidad.cupon.codigo}
                    </div>
                  </div>

                  {/* QR generado específicamente para el cupón de fidelidad */}
                  <div className="flex justify-center shrink-0">
                    <img
                      src={`https://quickchart.io/qr?text=${encodeURIComponent(estadoFidelidad.cupon.codigo)}&size=110`}
                      alt={`QR del cupón ${estadoFidelidad.cupon.codigo}`}
                      className="rounded-lg border border-emerald-300 bg-white p-1 shadow-sm"
                    />
                  </div>
                </div>
              )}

              {cargando || cargandoFidelidad ? (
                <p className="text-center text-stone-400 animate-pulse py-10">Cargando cupones desde la nube...</p>
              ) : cupones.length === 0 && !estadoFidelidad.cupon ? (
                <div className="text-center py-10">
                  <p className="text-stone-500 font-medium">No tienes cupones disponibles en este momento.</p>
                </div>
              ) : (
                cupones.map((cupon) => (
                  <div key={cupon.id} className="border border-emerald-200 bg-emerald-50 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">

                    <div className="flex-1">
                      <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1 block">
                        {cupon.promocion?.nombre || "Cupón de Fidelidad"}
                      </span>
                      <p className="text-stone-800 text-sm font-medium">
                        {cupon.promocion ? (
                          <>
                            ¡Lo sentimos! Tu pedido superó el tiempo de espera. Tienes un beneficio de{" "}
                            <strong className="text-emerald-700">
                              {cupon.promocion.tipo === "porcentaje"
                                ? `${cupon.promocion.valor}%`
                                : `$${cupon.promocion.valor} MXN`}
                            </strong>{" "}
                            de descuento.
                          </>
                        ) : (
                          <>
                            ¡Felicidades! Has canjeado tus puntos. Tienes un beneficio de{" "}
                            <strong className="text-emerald-700">20%</strong> de descuento por tu lealtad.
                          </>
                        )}
                        {" "}Muestra este QR en caja.
                      </p>
                      <div className="mt-3 inline-block bg-white border-2 border-dashed border-emerald-300 px-4 py-2 rounded-lg font-mono text-lg font-bold text-emerald-800 tracking-widest">
                        {cupon.codigo}
                      </div>
                    </div>

                    <div className="flex justify-center shrink-0">
                      <img
                        src={`https://quickchart.io/qr?text=${encodeURIComponent(cupon.codigo)}&size=110`}
                        alt={`QR del cupón ${cupon.codigo}`}
                        className="rounded-lg border border-emerald-200 bg-white p-1 shadow-sm"
                      />
                    </div>

                    <div className="flex flex-col gap-2 shrink-0">
                      <button onClick={() => eliminarCupon(cupon.id)} className="flex items-center justify-center gap-2 text-rose-600 bg-rose-50 hover:bg-rose-100 text-sm font-semibold px-4 py-2.5 rounded-lg transition">
                        <Trash2 className="h-4 w-4" /> Eliminar
                      </button>
                    </div>

                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
