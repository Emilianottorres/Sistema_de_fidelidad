import { NextResponse } from "next/server";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(request: Request) {
  try {
    const { correo, codigo, nombrePromo, descuento } = await request.json();

    const qrUrl = `https://quickchart.io/qr?text=${encodeURIComponent(codigo)}&size=220`;

    const { data, error } = await resend.emails.send({
      from: "Restaurante ESCOM <onboarding@resend.dev>",
      to: [correo],
      subject: `🎁 ¡Tienes un cupón de descuento! (${codigo})`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; padding: 24px; text-align: center;">
          <h2 style="color: #059669; margin-bottom: 8px;">${nombrePromo}</h2>
          <p style="color: #4b5563; font-size: 15px;">
            ¡Hola! Has recibido un beneficio de <strong>${descuento}</strong> para tu próxima visita.
          </p>
          <div style="margin: 24px 0;">
            <img src="${qrUrl}" alt="Código QR del cupón" style="border-radius: 8px; border: 2px dashed #10b981; padding: 8px;" />
          </div>
          <p style="font-family: monospace; font-size: 20px; font-weight: bold; letter-spacing: 2px; color: #111827; background: #f3f4f6; padding: 10px; border-radius: 8px;">
            ${codigo}
          </p>
          <p style="color: #6b7280; font-size: 12px; margin-top: 16px;">
            Muestra este código QR en caja para aplicar tu descuento al instante.
          </p>
        </div>
      `,
    });

    if (error) {
      return NextResponse.json({ error }, { status: 400 });
    }

    return NextResponse.json({ ok: true, data });
  } catch (err) {
    return NextResponse.json({ error: "Error al enviar el correo" }, { status: 500 });
  }
}