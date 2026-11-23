"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Clock, Ticket, Trash2, LogOut, AlertTriangle } from "lucide-react";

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

export default function ClientePage() {
  const router = useRouter();
  const [cupones, setCupones] = useState<Cupon[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mensajeAdvertencia, setMensajeAdvertencia] = useState(""); // Nuevo estado para advertencias
  const [correoCliente, setCorreoCliente] = useState(""); // Estado para guardar el correo donde llegará el cupón

  // 1. LEER CUPONES Y SU PROMOCIÓN ASOCIADA (JOIN)
  const cargarCupones = async (silencioso = false) => {
    if (!silencioso) setCargando(true);
    const { data, error } = await supabase
      .from("cupon")
      .select("id, codigo, fecha_emision, promocion(nombre, tipo, valor)")
      .order("fecha_emision", { ascending: false });

    if (!error && data) {
      // @ts-ignore - Evitar alertas de tipado estricto por el Join de Supabase
      setCupones(data);
    }
    if (!silencioso) setCargando(false);
  };

  useEffect(() => {
    cargarCupones();

    // BLOQUE NUEVO: Escucha cambios en tiempo real en la tabla "cupon" (Supabase Realtime)
    // Si el cajero cobra y elimina un cupón desde otra pantalla, esta lista se actualiza sola
    const canalCupones = supabase
      .channel("cambios-cupones-cliente")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "cupon" },
        () => {
          cargarCupones(true); // Recarga en segundo plano sin mostrar el texto de "Cargando..."
        }
      )
      .subscribe();

    // Limpiamos el canal cuando el usuario cierra o cambia de pantalla
    return () => {
      supabase.removeChannel(canalCupones);
    };
  }, []);

  // 2. CREAR CUPÓN (Validando el panel del administrador)
  const generarCuponRetraso = async () => {
    setMensajeAdvertencia(""); // Limpiar advertencias previas

    // Buscar si hay al menos una promoción activa (traemos también nombre, tipo y valor para el correo)
    const { data: promoActiva, error: promoError } = await supabase
      .from("promocion")
      .select("id, nombre, tipo, valor")
      .eq("activa", true)
      .limit(1)
      .single();

    // Si no hay promociones activas, lanzamos la advertencia
    if (promoError || !promoActiva) {
      setMensajeAdvertencia("Aviso: El administrador ha desactivado todas las campañas. No es posible generar compensaciones en este momento.");
      return;
    }

    // Si hay promoción activa, generamos el cupón amarrado a ese id_promocion
    const codigoUnico = `RETRASO-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const { error } = await supabase.from("cupon").insert([
      { 
        codigo: codigoUnico,
        id_promocion: promoActiva.id,
        limite_usos_por_usuario: 1 
      }
    ]);

    if (!error) {
      // BLOQUE NUEVO: Envío automático del cupón y su QR por correo usando nuestra API de Resend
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
            nombrePromo: promoActiva.nombre || "Compensación por Retraso",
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

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      <header className="bg-stone-900 text-white px-6 py-4 flex justify-between items-center shadow-md">
        <div className="flex items-center gap-3">
          <Ticket className="h-6 w-6 text-fuchsia-400" />
          <h1 className="text-xl font-bold tracking-wide">
            Mi Perfil <span className="text-stone-400 text-sm font-normal ml-2">| Vista de Cliente</span>
          </h1>
        </div>
        <button onClick={() => router.push("/")} className="flex items-center gap-2 text-sm text-stone-300 hover:text-white transition">
          <LogOut className="h-4 w-4" /> Cerrar Sesión
        </button>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-6 flex flex-col md:flex-row gap-8 mt-8">
        
        {/* Panel Izquierdo */}
        <div className="w-full md:w-1/3">
          <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-8 text-center flex flex-col items-center">
            <div className="h-16 w-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-4">
              <Clock className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold text-stone-900 mb-2">Simular Retraso</h2>
            <p className="text-sm text-stone-500 mb-6">
              Presiona aquí para simular que un repartidor tardó más de 15 minutos.
            </p>

            {/* BLOQUE NUEVO: Campo para escribir el correo al que se enviará el cupón */}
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
              {cargando ? (
                <p className="text-center text-stone-400 animate-pulse py-10">Cargando cupones desde la nube...</p>
              ) : cupones.length === 0 ? (
                <div className="text-center py-10">
                  <p className="text-stone-500 font-medium">No tienes cupones disponibles en este momento.</p>
                </div>
              ) : (
                cupones.map((cupon) => (
                  <div key={cupon.id} className="border border-emerald-200 bg-emerald-50 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    
                    <div className="flex-1">
                      {/* Leemos el nombre y valor de la promoción desde la base de datos */}
                      <span className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1 block">
                        {cupon.promocion?.nombre || "Compensación Automática"}
                      </span>
                      <p className="text-stone-800 text-sm font-medium">
                        ¡Lo sentimos! Tu pedido superó el tiempo de espera. Tienes un beneficio de{" "}
                        <strong className="text-emerald-700">
                          {cupon.promocion?.tipo === "porcentaje" 
                            ? `${cupon.promocion?.valor}%` 
                            : `$${cupon.promocion?.valor} MXN`}
                        </strong>{" "}
                        de descuento. Muestra este QR en caja.
                      </p>
                      <div className="mt-3 inline-block bg-white border-2 border-dashed border-emerald-300 px-4 py-2 rounded-lg font-mono text-lg font-bold text-emerald-800 tracking-widest">
                        {cupon.codigo}
                      </div>
                    </div>

                    {/* BLOQUE NUEVO: Imagen del código QR generada con QuickChart para escanear en caja */}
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