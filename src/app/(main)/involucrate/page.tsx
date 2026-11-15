import Image from 'next/image';
import Hero from '@/components/Hero';
import { Modal } from '@/components/Modal';
import { FacebookIcon, InstagramIcon } from '@/components/Icons';
import SmartLink from '@/lib/SmartLink';
import LogoCarousel from '@/components/LogoCarousel';
import { getSponsorsData, getCarouselsForPlace } from '@/lib/data/sponsors';
import { SponsorType } from '@/types';
import { SITE_URL } from '@/lib/site';
import type { Metadata } from 'next';

export const generateMetadata = (): Metadata => {
  return {
    title: 'Involucrate',
    description:
      'Ayudanos a ayudar: hogares transitorios, traslados solidarios, donaciones, castraciones y denuncia de maltrato animal en Maldonado, Uruguay.',
    alternates: {
      canonical: `${SITE_URL}/involucrate`,
    },
    openGraph: {
      url: `${SITE_URL}/involucrate`,
    },
  };
};

export default async function INVOLUCRATE() {
  const [sponsors, carousels] = await Promise.all([
    getSponsorsData(),
    getCarouselsForPlace('involucrate'),
  ]);
  const sponsorMap = new Map<string, SponsorType>(sponsors.map((s) => [s.id, s]));

  return (
    <div className="flex flex-col items-center gap-8 w-full min-h-screen bg-paper-light overflow-hidden">
      <Hero imgURL="/perrito-negro-respaldo.webp" />
      {/* DENUNCIA EL MALTRATO SECTION */}
      <section id="denuncia-maltrato" className="w-full flex flex-col items-center justify-center ">
        <section className="flex flex-col lg:flex-row gap-4  py-4 w-full   justify-center items-center">
          <section className="flex flex-col md:flex-row gap-4 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <div className="flex flex-col gap-4   text-start text-ink px-2">
              <h3 className="font-display text-4xl uppercase text-ink">DENUNCIA EL MALTRATO</h3>
              <p className=" text-ink text-2xl font-bold text-balance">
                Pueden haber diversas formas de maltrato:{' '}
              </p>
              <ul className="list-disc pl-4  text-ink">
                <li className="text-xl font-semibold">Animales atados sin resguardo</li>
                <li className="text-xl font-semibold">Lastimados sin asistencia</li>
                <li className="text-xl font-semibold">Falta de alimento, falta de agua</li>
                <li className="text-xl font-semibold">Sueltos en la vía pública</li>
                <li className="text-xl font-semibold">O directamente violencia física...</li>
              </ul>
            </div>
            <Image
              src={'/perro-maltratado.webp'}
              alt="perro en malas condiciones"
              width={300}
              height={400}
              className="w-full md:w-1/3 h-auto aspect-video md:aspect-square object-cover rounded-sticker border-4 border-paper-light shadow-sticker-sm "
            />
          </section>
        </section>
        <section className="flex flex-col lg:flex-row gap-4  py-12 w-full   justify-center items-center bg-paper">
          <section className="flex flex-col  gap-8 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <h3 className="font-display text-4xl uppercase text-ink">
              El consejo para dar una solución inmediata y dependiendo de cada caso siempre es:
            </h3>
            <ul className="display flex flex-col gap-8 list-decimal pl-4  text-ink items-center justify-center w-fit">
              <li className=" text-ink text-xl font-bold text-balance">
                Hablar en buenos términos con los dueños, ofrecer ayuda (puede ser con medicación,
                cucha para resguardo, llevarlo a castrar, cadena más larga). Desde este espacio se
                pueden hacer pedidos de colaboración para ayudar a ese animal que necesita ser
                salvado cuanto antes.
              </li>
              <li className=" text-ink text-xl font-bold text-balance">
                Si no hay cambio, no acceden o es imposible hacerlo: hacer la denuncia ante INBA a
                través del siguiente
                <a
                  className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 "
                  href="https://www.mgap.gub.uy/bienestaranimal/formulariodenunciante.aspx"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Formulario
                </a>
                , adjuntando pruebas (fotos, videos, audio, denuncia policial si la hay).
              </li>
            </ul>
            <div className="flex flex-col gap-4 text-start rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker p-8 w-full max-w-4xl ">
              <p className=" text-ink text-lg font-bold text-balance">
                Se recomienda hacer previamente la denuncia policial para luego adjuntarla al
                formulario de INBA. Se hace en cualquier seccional, sí o sí deben tomarla.
              </p>
              <p className=" text-ink text-lg font-bold text-balance">
                Luego ampliar todo al mail{' '}
                <a
                  href="mailto:denunciasinba@mgap.gub.uy"
                  className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 "
                >
                  denunciasinba@mgap.gub.uy
                </a>
                .
              </p>
              <div className=" text-ink text-lg font-bold text-balance">
                <h4 className="text-xl">Teléfonos nacionales para asesoramiento:</h4>
                <a
                  href="tel:+59829081169"
                  className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 "
                >
                  2908 1169
                </a>
                |
                <a
                  href="tel:+59829081271"
                  className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 "
                >
                  2908 1271
                </a>
                |
                <a
                  href="tel:+59829087931"
                  className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 "
                >
                  2908 7931
                </a>
                int 133-138 para todos|
                <a
                  href="tel:+59894747542"
                  className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 "
                >
                  094 747 542
                </a>
                .
              </div>
            </div>
          </section>
        </section>
      </section>

      {/* CASTRACIONES SECTION */}
      <section id="castraciones" className="w-full flex flex-col items-center justify-center ">
        <section className="flex flex-col lg:flex-row gap-4  py-4 w-full   justify-center items-center">
          <section className="flex flex-col md:flex-row-reverse gap-4 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <div className="flex flex-col gap-4   text-start text-ink px-2">
              <h3 className="font-display text-4xl uppercase text-ink">CASTRACIONES</h3>
              <p className=" text-ink text-2xl font-bold text-balance">
                En Uruguay, la esterilización (castración) de perros y gatos es obligatoria según el
                Decreto N° 57/023, que implementa la Ley 19.889. Esta obligación se aplica a todos
                los perros y gatos que viven en el país y es una medida para controlar
                superpoblación.
              </p>
            </div>
            <Image
              src={'/castraciones-perros-generica-1024x576.webp'}
              alt="perro en malas condiciones"
              width={300}
              height={400}
              className="w-full md:w-1/3 h-auto aspect-video md:aspect-square object-cover rounded-sticker border-4 border-paper-light shadow-sticker-sm "
            />
          </section>
        </section>
        <section className="flex flex-col  gap-4  py-12 w-full   justify-center items-center bg-paper">
          <section className="flex flex-col  gap-8 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <p className=" text-ink text-lg font-extrabold ">
              A los 6 meses de edad el animal ya está en condiciones de ser castrado, sea perra/o o
              gata/o.{' '}
            </p>
            <p className=" text-ink text-lg font-bold ">
              <strong>
                Esterilizar no solo es un acto de responsabilidad sino también de amor.
              </strong>{' '}
              No solo frena la reproducción de animales sino que previene muchas enfermedades, es
              muy positivo para los animalitos y la recuperación de la operación es muy rápida.
            </p>
            <h4 className=" text-ink text-lg font-bold ">
              En Maldonado existen diferentes programas de castraciones gratuitas en todo el
              departamento.
            </h4>
            <div className="flex flex-col gap-4 text-start rounded-sticker border-4 border-paper-light bg-paper-light shadow-sticker p-8 w-full max-w-4xl ">
              <ul className="display flex flex-col gap-8 list-disc pl-4  text-ink  w-fit">
                <li className=" text-ink text-xl font-bold text-balance">
                  <strong>CANINAS</strong> a cargo de la Intendencia en conjunto con INBA, pueden
                  ver requisitos, calendario y agenda en este
                  <a
                    className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 "
                    href="https://www.gub.uy/tramites/castraciones-caninas-gratuitas-maldonado"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    link
                  </a>
                  , También pueden agendarse a los siguientes contactos:
                  <ul className="display flex flex-col  list-disc pl-4  text-ink  w-fit">
                    <li className=" text-ink text-xl font-bold text-balance">
                      Refugio Departamental
                      <a
                        href="tel:+59842244897"
                        className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2"
                      >
                        4224 4897
                      </a>
                    </li>
                    <li className=" text-ink text-xl font-bold text-balance">
                      Municipio de Maldonado
                      <a
                        href="tel:+59842233887"
                        className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2"
                      >
                        4223 3887
                      </a>
                    </li>
                    <li className=" text-ink text-xl font-bold text-balance">
                      Municipio de San Carlos
                      <a
                        href="tel:+59842669222"
                        className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2"
                      >
                        4266 9222
                      </a>
                    </li>
                    <li className=" text-ink text-xl font-bold text-balance">
                      Municipio de Pan de Azúcar
                      <a
                        href="tel:+59844346283"
                        className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2"
                      >
                        4434 6283
                      </a>
                    </li>
                    <li className=" text-ink text-xl font-bold text-balance">
                      Municipio de Aiguá
                      <a
                        href="tel:+59844462027"
                        className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2"
                      >
                        4446 2027
                      </a>
                    </li>
                    <li className=" text-ink text-xl font-bold text-balance">
                      Municipio de Punta del Este
                      <a
                        href="tel:+59842446162"
                        className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2"
                      >
                        4244 6162
                      </a>
                    </li>
                    <li className=" text-ink text-xl font-bold text-balance">
                      Municipio de Garzón
                      <a
                        href="tel:+59844806004"
                        className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2"
                      >
                        4480 6004
                      </a>
                    </li>
                    <li className=" text-ink text-xl font-bold text-balance">
                      Municipio de Piriápolis
                      <a
                        href="tel:+59844323374"
                        className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2"
                      >
                        4432 3374
                      </a>
                    </li>
                    <li className=" text-ink text-xl font-bold text-balance">
                      Municipio de Solís
                      <a
                        href="tel:+59844390039"
                        className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2"
                      >
                        4439 0039
                      </a>
                    </li>
                  </ul>
                </li>
                <li className=" text-ink text-xl font-bold text-balance">
                  <strong>FELINAS</strong> a cargo de la Intendencia. Consultar información al
                  <a
                    className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 "
                    href="tel:+59842244897"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    4224 4897
                  </a>
                  .
                </li>
                <li className=" text-ink text-xl font-bold text-balance">
                  <strong>FELINAS Y CANINAS</strong> a cargo de SO.CO.BIO.MA en conjunto con INBA.
                  Consultar información al
                  <a
                    className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 "
                    href="tel:+59894811510"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    094 811 510
                  </a>
                  .
                </li>
              </ul>
            </div>
          </section>
        </section>
        <section className="flex flex-col  gap-4  py-12 w-full   justify-center items-center bg-paper-light">
          <section className="flex flex-col  gap-4 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <p className=" text-ink text-2xl text-center font-bold text-balance">
              También pueden encontrar información en nuestro Facebook o Instagram Por los Animales
              Maldonado.
            </p>
            <section className="flex flex-col items-center justify-center w-full bg-paper-light px-6 pt-12">
              <div className="flex flex-col gap-4   text-start text-ink px-2">
                <h3 className="font-bold text-4xl uppercase text-center text-balance">
                  siguenos en nuestras redes:
                </h3>
                <section className="flex flex-col md:flex-row gap-6 items-center justify-center ">
                  <a
                    href="https://www.facebook.com/PorLosAnimalesMaldonado"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Enlace a Facebook"
                  >
                    <span className="flex justify-center items-center p-4 rounded-full gap-2 text-2xl hover:bg-paper-light transition duration-300 ease-in-out">
                      <FacebookIcon
                        size={24}
                        color="currentColor"
                        title="Facebook"
                        className="w-6 h-6 text-ink hover:text-ink-300"
                      />
                      PorLosAnimalesMaldonado
                    </span>
                  </a>
                  <a
                    href="https://www.instagram.com/porlosanimales_maldonado/?hl=es"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Enlace a Instagram"
                  >
                    <span className="flex justify-center items-center p-4 rounded-full gap-2 text-2xl hover:bg-paper-light transition duration-300 ease-in-out">
                      <InstagramIcon
                        size={24}
                        color="currentColor"
                        title="Instagram"
                        className="w-6 h-6 text-ink hover:text-ink-300"
                      />
                      PorLosAnimalesMaldonado
                    </span>
                  </a>
                </section>
              </div>
            </section>
          </section>
        </section>
        <section className="flex flex-col  gap-4  py-4 w-full   justify-center items-center bg-paper">
          <section className="flex flex-col md:flex-row gap-4 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <div className="flex flex-col gap-4   text-start text-ink px-2">
              <h3 className="font-display text-4xl uppercase text-ink">CHIP</h3>
              <p className=" text-ink text-2xl font-bold text-balance">
                Cuando el animal es esterilizado se le coloca un chip de identificación con los
                datos del animal y su tenedor.
              </p>
              <p className=" text-ink text-2xl font-bold text-balance">
                En caso de haber llevado un animal de un tercero, puedes acceder al cambio de
                titular haciendo la solicitud por mail a
                <a
                  className="font-bold text-signal underline decoration-2 underline-offset-2 hover:text-ink transition duration-300 ease-in-out mx-2 ml-2 "
                  href="mailto:renac@mgap.gub.uy"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  renac@mgap.gub.uy
                </a>
                . adjuntando: número de cédula del animal, cédula del titular, teléfono y domicilio.
              </p>
            </div>
            <Image
              src={'/microchip_perro_implantacion.webp'}
              alt="perro en malas condiciones"
              width={300}
              height={400}
              className="w-full md:w-1/3 h-auto aspect-video md:aspect-square object-cover rounded-sticker border-4 border-paper-light shadow-sticker-sm "
            />
          </section>
          <section className="flex flex-col  gap-4 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <p className=" text-ink text-2xl font-bold ">
              También existe un formulario de INBA en el que el titular autoriza al tercero a llevar
              a castrar su animal.
            </p>
            <div className="flex flex-wrap gap-4 items-center justify-center">
              <SmartLink
                href="/Decreto_Ley_castraciones.pdf"
                download
                variant="primary"
                aria-label="Descargar decreto de Ley castraciones"
              >
                Descargar decreto de Ley castraciones
              </SmartLink>
              <SmartLink
                href="/formulario_INBA.jpg"
                download
                variant="primary"
                aria-label="Descargar formulario INBA"
              >
                Descargar formulario INBA
              </SmartLink>
            </div>
          </section>
        </section>
      </section>

      {/* HOGAR TRANSITORIO */}
      <section id="transitorio" className="w-full flex flex-col items-center justify-center ">
        <section className="flex flex-col lg:flex-row gap-4  py-4 w-full   justify-center items-center">
          <section className="flex flex-col md:flex-row-reverse gap-4 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <div className="flex flex-col gap-4   text-start text-ink px-2">
              <h3 className="font-display text-4xl uppercase text-ink">SE HOGAR TRANSITORIO</h3>
              {/* <p className=" text-ink text-2xl font-bold text-balance">Pueden haber diversas formas de maltrato: </p> */}
              <ul className="list-disc pl-4  text-ink">
                <li className="text-xl font-semibold">Ofrecé tu casa como hogar temporal.</li>
                <li className="text-xl font-semibold">No tenemos refugio, ¡te necesitamos!</li>
                <li className="text-xl font-semibold">Cubrimos comida, vet y casita.</li>
                <li className="text-xl font-semibold">Vos das amor y un lugar seguro.</li>
                <li className="text-xl font-semibold">
                  Mientras buscamos su familia para siempre.
                </li>
              </ul>
            </div>
            <Image
              src={'/perrito-negro-dormido.webp'}
              alt="perro en malas condiciones"
              width={300}
              height={400}
              className="w-full md:w-1/3 h-auto aspect-video md:aspect-square object-cover rounded-sticker border-4 border-paper-light shadow-sticker-sm "
            />
          </section>
        </section>
        <section className="flex flex-col lg:flex-row gap-4  py-12 w-full   justify-center items-center bg-paper">
          <section className="flex flex-col  gap-8 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <p className=" text-ink text-2xl font-bold ">
              Dado que no somos refugio ni tenemos espacio físico, para poder rescatar y ayudar es
              fundamental contar con hogares transitorios. Sin estos nuestra tarea se hace
              imposible.
            </p>
            <h4 className="font-display text-4xl uppercase text-ink"> ¿Cómo funciona?</h4>
            <p className=" text-ink text-2xl font-bold ">
              Muy fácil! Vos prestás un espacio en tu hogar mientras nosotros nos hacemos cargo de
              todos los gastos del animalito (alimento, atención veterinaria, proporcionamos casita,
              etc.) y de encontrarle una familia definitiva
            </p>
            <h4 className="font-display text-4xl uppercase text-ink">
              {' '}
              Sumate como hogar transitorio
            </h4>
            <p className=" text-ink text-2xl font-bold ">
              Si tienés el tiempo, el espacio y las ganas de cambiarle la vida a un animal
              rescatado, ¡te necesitamos! Unite al grupo de WhatsApp solo si estás realmente
              comprometido y disponible para ser hogar transitorio en algún momento.
            </p>
            <p className=" text-ink text-2xl font-bold ">
              No es necesario que estés listo ya mismo, pero sí que tengas la intención real de
              ayudar cuando se necesite.
            </p>
            <Modal buttonText="quiero ser hogar transitorio">
              <section className="flex flex-col items-center justify-around bg-paper w-full h-full p-4 text-center text-balance">
                <h4 className="font-display text-4xl uppercase text-ink">ACEPTO Y ME COMPROMETO</h4>
                <p className=" text-ink text-2xl font-bold ">
                  Al unirme al grupo confirmo que tengo disponibilidad para ser hogar transitorio
                  por al menos 7 días, y me uno al grupo sabiendo que podré ayudar cuando se me
                  necesite.
                </p>
                <SmartLink
                  href="https://chat.whatsapp.com/I1ooVnuS1xaEOkHNDt66bX"
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="primary"
                >
                  Unirme al grupo de transitorios
                </SmartLink>
              </section>
            </Modal>
          </section>
        </section>
      </section>
      {/* TRASLADOS SOLIDARIOS */}
      <section
        id="traslados-solidarios"
        className="w-full flex flex-col items-center justify-center "
      >
        <section className="flex flex-col lg:flex-row gap-4  py-4 w-full   justify-center items-center">
          <section className="flex flex-col lg:flex-row gap-4 px-9 py-4 w-full  max-w-7xl justify-center items-center">
            <div className="flex flex-col gap-4   text-start text-ink px-2">
              <h3 className="font-display text-4xl uppercase text-ink">HAS TRASLADOS SOLIDARIOS</h3>
              <p className=" text-ink text-2xl font-bold ">
                Nuestra tarea es a diario y acompaña la vida normal de cada uno de nosotros, vidas
                como las de todos ustedes.{' '}
              </p>
              <p className=" text-ink text-2xl font-bold ">
                Muchas veces nos encontramos en horario laboral o con otras responsabilidades que no
                nos permiten abarcar todo.{' '}
              </p>
              <p className=" text-ink text-2xl font-bold ">
                Los traslados se necesitan permanentemente:{' '}
              </p>
              <ul className="list-disc pl-4 self-center  text-ink">
                <li className="text-xl font-semibold">para llevar un animal a la veterinaria,</li>
                <li className="text-xl font-semibold">para llevarlo a su transitorio </li>
                <li className="text-xl font-semibold">
                  o muchas veces, hasta su hogar definitivo.
                </li>
              </ul>

              <p className=" text-ink text-3xl text-center font-bold ">
                Sumate a ser traslado solidario!
              </p>
            </div>
            <Image
              src={'/perrito-negro-respaldo.webp'}
              alt="perro en malas condiciones"
              width={300}
              height={400}
              className="w-full lg:w-1/3 h-auto aspect-video lg:aspect-square object-cover rounded-sticker border-4 border-paper-light shadow-sticker-sm "
            />
          </section>
        </section>
        <Modal buttonText="unirme al grupo de traslados">
          <section className="flex flex-col items-center justify-around bg-paper w-full h-full p-4 text-center text-balance">
            <h4 className="font-display text-4xl uppercase text-ink">ACEPTO Y ME COMPROMETO</h4>
            <p className=" text-ink text-2xl font-bold ">
              Al unirme al grupo confirmo que tengo disponibilidad para realizar traslados
              solidarios de animales, y me comprometo a ayudar cuando se me necesite, siempre que
              esté dentro de mis posibilidades.
            </p>
            <SmartLink
              href="https://chat.whatsapp.com/CaCS6HsIGVP4aKz06rCeVi"
              target="_blank"
              rel="noopener noreferrer"
              variant="primary"
            >
              Unirme al grupo de traslados
            </SmartLink>
          </section>
        </Modal>
      </section>
      {/* DIFUSION */}
      <section className="flex flex-col  gap-4  py-4 w-full   justify-center items-center bg-paper">
        <section className="flex flex-col md:flex-row-reverse gap-4 px-9 py-4 w-full  max-w-7xl justify-center items-center">
          <div className="flex flex-col gap-4   text-start text-ink px-2">
            <h3 className="font-display text-4xl uppercase text-ink">DIFUSIÓN</h3>
            <p className=" text-ink text-2xl font-bold text-balance">
              Los pedidos de ayuda se canalizan por nuestras redes sociales, principalmente
              Instagram y Facebook, donde hacemos visible cada caso.
            </p>
            <p className=" text-ink text-2xl font-bold text-balance">
              Es fundamental para nosotros tener el mayor alcance posible y de esa manera llegar a
              más usuarios que se quieran sumar a ayudar y a adoptar.
            </p>
            <p className=" text-ink text-2xl font-bold text-balance">
              Podes seguirnos en nuestras cuentas y ayudarnos a difundir para llegar a más personas:
            </p>
          </div>
          <Image
            src={'/redes-16-9.jpg'}
            alt="redes"
            width={300}
            height={400}
            className="w-full md:hidden h-auto aspect-video md:aspect-square object-cover rounded-sticker border-4 border-paper-light shadow-sticker-sm "
          />
          <Image
            src={'/redes-1-1.jpg'}
            alt="perro en malas condiciones"
            width={300}
            height={400}
            className=" hidden md:block w-1/3 h-auto aspect-video md:aspect-square object-cover rounded-sticker border-4 border-paper-light shadow-sticker-sm "
          />
        </section>
        <section className="flex flex-col md:flex-row  items-center justify-center ">
          <a
            href="https://www.facebook.com/PorLosAnimalesMaldonado"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Enlace a Facebook"
          >
            <span className="flex justify-center items-center p-4 rounded-full gap-2 text-2xl hover:bg-paper-light transition duration-300 ease-in-out">
              <FacebookIcon
                size={24}
                color="currentColor"
                title="Facebook"
                className="w-6 h-6 text-ink hover:text-ink-300"
              />
              PorLosAnimalesMaldonado
            </span>
          </a>
          <a
            href="https://www.instagram.com/porlosanimales_maldonado/?hl=es"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Enlace a Instagram"
          >
            <span className="flex justify-center items-center p-4 rounded-full gap-2 text-2xl hover:bg-paper-light transition duration-300 ease-in-out">
              <InstagramIcon
                size={24}
                color="currentColor"
                title="Instagram"
                className="w-6 h-6 text-ink hover:text-ink-300"
              />
              porlosanimales_maldonado
            </span>
          </a>
        </section>
      </section>
      {/* Sponsors carousel */}
      {carousels.length > 0 && (
        <section className="flex flex-col items-center justify-center w-full py-12">
          {carousels.map((carousel) => {
            const logos = carousel.sponsorIds
              .map((id) => sponsorMap.get(id))
              .filter((s): s is SponsorType => s !== undefined)
              .map((s) => ({ src: s.image.imgUrl, alt: s.image.imgAlt, href: s.href }));
            return logos.length > 0 ? (
              <LogoCarousel
                key={carousel.id}
                speed={carousel.speed}
                reverse={carousel.direction === 'reverse'}
                logos={logos}
              />
            ) : null;
          })}
        </section>
      )}
    </div>
  );
}
