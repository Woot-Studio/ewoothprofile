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

const BASE_URL = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");

export function assetUrl(path: string): string {
  return `${BASE_URL}${path.replace(/^\/+/, "")}`;
}
