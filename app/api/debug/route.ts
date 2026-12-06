export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const infos: string[] = [];
  infos.push(`URL configurada: ${url}`);
  infos.push(`ANON key configurada: ${anonKey ? 'SÍ (' + anonKey.length + ' chars)' : 'NO'}`);
  infos.push(`ANON key empieza por: ${anonKey ? anonKey.substring(0, 30) : '(vacía)'}`);
  infos.push(`SUPABASE_SERVICE_ROLE_KEY configurada: ${process.env.SUPABASE_SERVICE_ROLE_KEY ? 'SÍ (' + process.env.SUPABASE_SERVICE_ROLE_KEY.length + ' chars)' : 'NO'}`);

  if (!anonKey) {
    return new Response(JSON.stringify({ error: 'ANON key no cargada. ¿Reiniciaste el servidor después de editar .env.local?' }, null, 2), { status: 500 });
  }

  try {
    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(url!, anonKey);

    const { data, error } = await supabase.from('usuarios_mock').select('correo, password, rol').limit(5);

    if (error) {
      infos.push(`ERROR Supabase: ${error.message} (código ${error.code})`);
      return new Response(JSON.stringify({ infos, data: null }, null, 2), { status: 401 });
    }

    infos.push(`Consulta usuarios_mock: EXITO — ${data.length} filas`);
    data.forEach((u: any) => infos.push(`  - ${u.correo} / rol ${u.rol}`));

    return new Response(JSON.stringify({ infos, data }, null, 2), { status: 200 });
  } catch (e: any) {
    infos.push(`EXCEPCIÓN: ${e.message}`);
    return new Response(JSON.stringify({ infos, error: e.message }, null, 2), { status: 500 });
  }
}
