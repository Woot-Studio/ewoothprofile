export function whatsappLink(message: string): string {
  return "https://wa.me/62881080664997?text=" + encodeURIComponent(message);
}

export const WA = whatsappLink("Halo Ewooth Studio, saya ingin konsultasi tentang website.");

export function planWhatsApp(name: string, price: string): string {
  return whatsappLink(
    `Halo Ewooth Studio, saya tertarik dengan paket ${name} (${price}). Boleh konsultasi tentang kebutuhan website saya?`,
  );
}

export const MAIL = "mailto:ewoothstudio@gmail.com";
