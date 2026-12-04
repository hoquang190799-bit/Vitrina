/* =============================================================
 * Legal pages (Terms, Privacy, Refunds) in Spanish and English.
 * ⚠️ TEMPLATE: review with a lawyer before launch, and replace
 *   {name}, {legal} and {email} values in shared/catalog.ts (SITE).
 * Payment providers (Dodo Payments) require these pages to approve
 * your account, and Meta ads link to them too.
 * ============================================================= */
type Doc = { title: string; updated: string; sections: { h: string; p: string }[] };
type Docs = Record<'terms' | 'privacy' | 'refunds', Doc>;

export const LEGAL: Record<'es' | 'en', Docs> = {
  es: {
    terms: {
      title: 'Términos y condiciones',
      updated: 'Última actualización: diciembre de 2026',
      sections: [
        { h: '1. El servicio', p: '{name} es una herramienta en línea que genera fotos de catálogo con inteligencia artificial a partir de las imágenes de prendas que subes: tu prenda se muestra puesta en modelos sintéticos creados por IA (no son personas reales) sobre fondos de estudio o de exterior. El servicio es operado por {legal}.' },
        { h: '2. Tu cuenta', p: 'Ingresas con tu cuenta de Google o con tu correo y contraseña. Eres responsable de la actividad de tu cuenta y de mantener tu acceso seguro.' },
        { h: '3. Créditos y pagos', p: 'Cada crédito permite una generación de 3 fotos. Los créditos se compran con un pack de pago único o con un plan mensual, procesados por Dodo Payments, que actúa como vendedor registrado (merchant of record) y gestiona los impuestos aplicables. Los planes mensuales se renuevan automáticamente cada mes y suman sus créditos en cada renovación; puedes cancelarlos en cualquier momento desde "Gestionar plan" y seguirán activos hasta el final del período pagado. Los créditos no vencen mientras el servicio esté activo.' },
        { h: '4. Tu contenido', p: 'Solo puedes subir fotos de prendas y productos que te pertenecen o que tienes derecho a usar. El servicio no permite subir fotos de personas como modelo.' },
        { h: '5. Uso aceptable de la IA', p: 'Está prohibido usar {name} para: crear contenido sexual, desnudos o sugerente; suplantar o imitar a personas reales (deepfakes, intercambio de rostros); crear contenido engañoso, ilegal, violento o discriminatorio; o infringir marcas y derechos de autor de terceros. Las imágenes se generan con modelos de Google que aplican filtros de seguridad, y podemos suspender cuentas que incumplan estas reglas.' },
        { h: '6. Fotos generadas', p: 'Puedes usar las fotos que generas para promocionar y vender tus productos (redes sociales, avisos, catálogo y sitio web). Las fotos son creadas por IA: revisa que representen fielmente tu producto antes de publicarlas. No debes usarlas para engañar a tus clientes sobre las características del producto.' },
        { h: '7. Limitación de responsabilidad', p: 'El servicio se entrega "tal cual". La IA puede producir resultados imperfectos. Si una generación falla, devolvemos el crédito automáticamente.' },
        { h: '8. Contacto', p: 'Para cualquier consulta escríbenos a {email}.' },
      ],
    },
    privacy: {
      title: 'Política de privacidad',
      updated: 'Última actualización: diciembre de 2026',
      sections: [
        { h: 'Qué datos recopilamos', p: 'Tu correo electrónico (y, si ingresas con Google, tu nombre y foto de perfil); las imágenes que subes y las fotos generadas; y tu saldo de créditos e historial de compras. No guardamos datos de tu tarjeta: los pagos los procesa Dodo Payments.' },
        { h: 'Para qué los usamos', p: 'Para darte acceso a tu cuenta, generar y guardar tus fotos, registrar tus créditos y responder tus consultas.' },
        { h: 'Con quién los compartimos', p: 'Con proveedores necesarios para operar el servicio: Google (inicio de sesión y generación de imágenes con Gemini en Google Cloud Vertex AI), Resend (correos del servicio), Supabase (almacenamiento de datos), Cloudflare (alojamiento) y Dodo Payments (pagos). No vendemos tus datos.' },
        { h: 'Tus derechos', p: 'De acuerdo con la legislación de protección de datos personales aplicable en tu país, puedes pedir acceso, rectificación o eliminación de tus datos escribiendo a {email}.' },
        { h: 'Conservación', p: 'Guardamos tus fotos mientras tu cuenta esté activa o hasta que pidas eliminarlas.' },
      ],
    },
    refunds: {
      title: 'Política de reembolsos',
      updated: 'Última actualización: diciembre de 2026',
      sections: [
        { h: 'Generaciones fallidas', p: 'Si la IA no logra crear tus fotos, el crédito se devuelve automáticamente a tu cuenta.' },
        { h: 'Créditos sin usar', p: 'Puedes pedir el reembolso de un pack si no has usado ninguno de sus créditos, dentro de los 14 días posteriores a la compra.' },
        { h: 'Planes mensuales', p: 'Puedes cancelar tu plan cuando quieras desde "Gestionar plan": no se te cobrará el mes siguiente. Si un cobro mensual se hizo sin que usaras ninguno de los créditos de ese mes, puedes pedir su reembolso dentro de los 14 días posteriores al cobro.' },
        { h: 'Resultados insatisfactorios', p: 'Si una generación salió con problemas claros (por ejemplo, la prenda no corresponde), escríbenos con el detalle y te devolvemos el crédito.' },
        { h: 'Cómo solicitarlo', p: 'Escribe a {email} con el correo de tu cuenta y la fecha de compra. Los reembolsos se procesan a través de Dodo Payments al mismo medio de pago.' },
      ],
    },
  },
  en: {
    terms: {
      title: 'Terms & conditions',
      updated: 'Last updated: December 2026',
      sections: [
        { h: '1. The service', p: '{name} is an online tool that generates AI catalog photos from the garment images you upload: your garment is shown worn by synthetic, AI-generated models (not real people) on studio or outdoor backgrounds. The service is operated by {legal}.' },
        { h: '2. Your account', p: 'You sign in with your Google account or with your email and password. You are responsible for activity on your account and for keeping your access secure.' },
        { h: '3. Credits and payments', p: 'Each credit allows one generation of 3 photos. Credits are bought with a one-time pack or a monthly plan, processed by Dodo Payments, which acts as merchant of record and handles applicable taxes. Monthly plans renew automatically each month and add their credits on every renewal; you can cancel anytime from "Manage plan" and the plan stays active until the end of the paid period. Credits do not expire while the service is active.' },
        { h: '4. Your content', p: 'Only upload photos of garments and products you own or have the right to use. The service does not allow uploading photos of people as the model.' },
        { h: '5. Acceptable use of AI', p: 'You may not use {name} to: create sexual, nude or suggestive content; impersonate or imitate real people (deepfakes, face swaps); create misleading, illegal, violent or discriminatory content; or infringe third-party trademarks or copyrights. Images are generated with Google models that apply safety filters, and we may suspend accounts that break these rules.' },
        { h: '6. Generated photos', p: 'You may use the photos you generate to promote and sell your products (social media, ads, catalog and website). Photos are AI-generated: check that they faithfully represent your product before posting. Do not use them to mislead customers about product features.' },
        { h: '7. Limitation of liability', p: 'The service is provided "as is". AI may produce imperfect results. If a generation fails, the credit is refunded automatically.' },
        { h: '8. Contact', p: 'For any question, write to {email}.' },
      ],
    },
    privacy: {
      title: 'Privacy policy',
      updated: 'Last updated: December 2026',
      sections: [
        { h: 'What we collect', p: 'Your email (and, if you sign in with Google, your name and profile photo); the images you upload and the photos generated; and your credit balance and purchase history. We do not store card details: payments are processed by Dodo Payments.' },
        { h: 'How we use it', p: 'To give you access to your account, generate and store your photos, keep track of your credits and answer your questions.' },
        { h: 'Who we share it with', p: 'Providers needed to run the service: Google (sign-in and image generation with Gemini on Google Cloud Vertex AI), Resend (service emails), Supabase (data storage), Cloudflare (hosting) and Dodo Payments (payments). We do not sell your data.' },
        { h: 'Your rights', p: 'Under the personal data protection law that applies in your country, you can request access, correction or deletion of your data by writing to {email}.' },
        { h: 'Retention', p: 'We keep your photos while your account is active or until you ask us to delete them.' },
      ],
    },
    refunds: {
      title: 'Refund policy',
      updated: 'Last updated: December 2026',
      sections: [
        { h: 'Failed generations', p: 'If the AI can’t create your photos, the credit is returned to your account automatically.' },
        { h: 'Unused credits', p: 'You can request a refund for a pack if none of its credits have been used, within 14 days of purchase.' },
        { h: 'Monthly plans', p: 'You can cancel your plan anytime from "Manage plan": you won’t be charged for the next month. If a monthly charge was made and you used none of that month’s credits, you can request a refund within 14 days of the charge.' },
        { h: 'Unsatisfactory results', p: 'If a generation has clear problems (for example, the garment doesn’t match), write to us with details and we will return the credit.' },
        { h: 'How to request', p: 'Write to {email} with your account email and purchase date. Refunds are processed through Dodo Payments to the original payment method.' },
      ],
    },
  },
};
