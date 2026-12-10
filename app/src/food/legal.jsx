/* RandomFood (9-12-2026, 4.72.0): la base legal. Él: «privacidad y base legal y todas esas cosas», con «Manu y el correo
 * rderandom.colaboraciones@gmail.com» como responsable. Son textos de partida (RGPD, LOPDGDD y LSSI) redactados para esta
 * app tal y como funciona hoy; si cambia lo que se guarda o con quién se comparte, hay que cambiarlos aquí. */
import React from "react";
import { Ventana } from "./ui";

export const CONTACTO = "rderandom.colaboraciones@gmail.com";
export const ACTUALIZADO = "10 de diciembre de 2026";

/* (10-12, 4.79.0) Él: «en la base legal tiene que salir que los administradores pueden hacer todo… eliminar publicaciones,
 * modificarlas, eliminar comentarios, eliminar grupos, eliminar gente de grupos, eliminar perfiles, borrar cuentas…
 * modificar avatares, modificar descripciones, eliminar enlaces de perfiles… todo lo que se puede hacer como usuario,
 * más todo lo que se puede hacer como administrador». Sale en la privacidad y en los términos. */
const PODERES = [
  "Ver cualquier publicación, perfil o grupo, aunque sea privado o esté archivado.",
  "Cambiar o borrar cualquier publicación (fotos, textos, etiquetas, sitio y notas) y archivarla.",
  "Borrar cualquier comentario.",
  "Borrar grupos, sacar a cualquiera de un grupo (también a quien lo creó) y cambiar sus ajustes, administradores y permisos.",
  "Cambiar o quitar el avatar, el nombre, el nombre de usuario, la descripción y los enlaces de cualquier perfil.",
  "Aprobar, rechazar, verificar y borrar cuentas (con todo lo que tengan).",
  "Y, además, todo lo que puede hacer cualquier persona con cuenta.",
];
export function PoderesAdmin() {
  return <>
    <P>Los administradores de RandomFood (hoy, solo Manu) pueden activar el «Modo admin». Con él activado pueden:</P>
    <L items={PODERES} />
    <P>Lo usan para moderar, atender denuncias y reclamaciones, corregir errores y hacer cumplir estas condiciones y las Normas de la comunidad. Los cambios importantes (borrar una cuenta o un grupo, cambiar un perfil ajeno) quedan registrados.</P>
  </>;
}

const P = ({ children }) => <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: "var(--text-2)" }}>{children}</p>;
const H = ({ children }) => <b style={{ fontSize: 15, marginTop: 6 }}>{children}</b>;
const L = ({ items }) => <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 4, fontSize: 14, lineHeight: 1.5, color: "var(--text-2)" }}>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
const Correo = () => <a href={"mailto:" + CONTACTO} style={{ color: "#FF4D3D", fontWeight: 700, overflowWrap: "anywhere" }}>{CONTACTO}</a>;

export function PoliticaPrivacidad() {
  return <>
    <P>Última actualización: {ACTUALIZADO}.</P>
    <H>Quién es el responsable</H>
    <P>Manu, creador de RandomStudio y de RandomFood. Para cualquier cosa sobre tus datos: <Correo />.</P>
    <H>Qué datos tratamos</H>
    <L items={[
      "De tu cuenta de Google al entrar: tu identificador, tu nombre y tu correo. No vemos tu contraseña.",
      "Tu perfil: nombre, nombre de usuario, avatar, descripción y los enlaces que pongas.",
      "Lo que subes: fotos, platos, sitios, fechas, precios, etiquetas, textos, notas, comentarios, me gusta e ideas.",
      "Tu actividad social: a quién sigues, quién te sigue, grupos, invitaciones, bloqueos, denuncias y reportes.",
      "Tus ajustes (cuenta privada, avisos…) y, si activas los avisos del móvil, la dirección técnica para enviártelos.",
      "Datos técnicos mínimos para que funcione y sea segura (fechas de acceso y registros de errores).",
    ]} />
    <P>No pedimos tu ubicación: los sitios los eliges tú. Las fotos se reducen en tu móvil antes de subirse, y en ese paso se pierden los datos ocultos de la cámara (como el GPS).</P>
    <H>Para qué y con qué base legal</H>
    <L items={[
      "Darte el servicio que pides: tu cuenta, tu registro, los grupos y las notas (ejecución del servicio, art. 6.1.b RGPD).",
      "Mantener la app segura: revisar las fotos con un filtro automático, atender denuncias y evitar abusos (interés legítimo, art. 6.1.f).",
      "Enviarte avisos al móvil, solo si los activas (consentimiento, art. 6.1.a; lo retiras desde Ajustes cuando quieras).",
    ]} />
    <P>No vendemos tus datos, no hay publicidad y no se usan para crear perfiles comerciales.</P>
    <H>El filtro de fotos</H>
    <P>Cada foto nueva la revisan dos modelos de inteligencia artificial (en Cloudflare) para detectar desnudos, violencia y otros contenidos prohibidos. Si la marcan o no pueden comprobarla, la foto no se publica hasta que una persona (un administrador) la revisa. Ninguna decisión que te afecte se toma solo de forma automática.</P>
    <H>Quién más ve tus datos</H>
    <L items={[
      "Las personas de RandomFood, según tus ajustes: lo público lo ve cualquiera con cuenta; lo de una cuenta privada, tus seguidores; lo de un grupo privado, su gente.",
      "Los administradores de la app, para aprobar cuentas y moderar (lo que pueden hacer está más abajo, en «Los administradores»).",
      "Proveedores que alojan y hacen funcionar la app, con contrato y solo para eso: Supabase (base de datos, en Londres), Cloudflare (servidor, fotos y filtro), Google (inicio de sesión), GitHub (la página de la app) y OpenStreetMap (búsqueda de sitios y mapa, sin tus datos personales).",
    ]} />
    <P>Algunos de estos proveedores pueden tratar datos fuera del Espacio Económico Europeo; lo hacen con las garantías del RGPD (decisión de adecuación, como la del Reino Unido, o cláusulas contractuales tipo).</P>
    <H>Los administradores</H>
    <PoderesAdmin />
    <H>Cuánto tiempo</H>
    <P>Mientras tengas la cuenta. Si la borras (Ajustes › Cuenta › Borrar mi cuenta) se borran tu perfil, tus comidas, tus fotos y tus notas. Lo borrado puede tardar hasta 30 días en desaparecer de las copias de seguridad. Las denuncias y registros de seguridad se guardan el tiempo necesario para atender reclamaciones.</P>
    <H>Tus derechos</H>
    <P>Puedes pedir acceso, rectificación, supresión, oposición, limitación y portabilidad de tus datos escribiendo a <Correo />. Casi todo lo puedes hacer tú mismo desde la app (editar el perfil, borrar publicaciones o la cuenta). Si no te atendemos bien, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</P>
    <H>Edad mínima</H>
    <P>Tienes que tener al menos 14 años para usar RandomFood.</P>
    <H>Cambios</H>
    <P>Si cambiamos esta política te lo diremos en la app.</P>
  </>;
}

export function TerminosUso() {
  return <>
    <P>Última actualización: {ACTUALIZADO}.</P>
    <H>Qué es RandomFood</H>
    <P>Una app gratuita para guardar y puntuar lo que comes, sola o con tu gente. La hace Manu (<Correo />). Al usarla aceptas estas condiciones y las Normas de la comunidad.</P>
    <H>Tu cuenta</H>
    <L items={[
      "Entras con Google y un administrador aprueba tu cuenta. Puede no aprobarla o retirarla si se incumplen las normas.",
      "Eres responsable de lo que se haga con tu cuenta. Tienes que tener al menos 14 años.",
      "Puedes borrar tu cuenta cuando quieras desde Ajustes.",
    ]} />
    <H>Lo que subes</H>
    <L items={[
      "Lo que subes sigue siendo tuyo. Nos das permiso para guardarlo y mostrarlo dentro de la app a quien tú elijas (según tu cuenta y tus grupos), solo para que el servicio funcione.",
      "Solo puedes subir fotos tuyas o que tengas derecho a usar, y no puedes subir datos personales de otros sin su permiso.",
      "Las fotos pasan un filtro automático y pueden quedar en revisión. Los administradores pueden ocultar o borrar lo que incumpla las normas.",
    ]} />
    <H>Los administradores</H>
    <PoderesAdmin />
    <H>Lo que no se puede hacer</H>
    <P>Todo lo que prohíben las Normas de la comunidad: desnudos o sexo, violencia, odio, acoso, spam, suplantar a alguien, intentar saltarse la seguridad o usar la app para algo ilegal.</P>
    <H>Denuncias</H>
    <P>Puedes denunciar una publicación o un perfil desde su menú «···». Si varias personas denuncian una publicación, se oculta hasta que un administrador la revise.</P>
    <H>Sin garantías</H>
    <P>La app se ofrece tal cual, gratis y sin garantía de que esté siempre disponible. Las notas son opiniones de quien las pone. No respondemos de lo que publiquen otras personas, aunque lo retiraremos en cuanto sepamos que incumple las normas o la ley.</P>
    <H>Cambios y ley aplicable</H>
    <P>Podemos cambiar estas condiciones y te lo diremos en la app. Se rigen por la ley española.</P>
  </>;
}

export function AvisoLegal() {
  return <>
    <H>Titular</H>
    <P>RandomFood es un proyecto personal de Manu (RandomStudio). Contacto: <Correo />.</P>
    <H>Objeto</H>
    <P>App gratuita para registrar y puntuar comidas con amigos. No tiene fines comerciales ni publicidad.</P>
    <H>Propiedad</H>
    <P>El diseño y el código de la app son de su titular. Los avatares usan Open Peeps (CC0). Los mapas son de OpenStreetMap y sus colaboradores (ODbL). Las fotos y textos son de quien los sube.</P>
    <H>Cookies y almacenamiento</H>
    <P>RandomFood no usa cookies de publicidad ni de análisis. Solo guarda en tu dispositivo lo imprescindible para funcionar: tu sesión, una copia de lo último que viste (para que abra rápido) y tus preferencias. Al ser técnico y necesario, no hace falta tu consentimiento (art. 22.2 LSSI). Se borra al cerrar sesión o al borrar los datos del navegador.</P>
  </>;
}

export const LEGAL = {
  privacidad: { titulo: "Política de privacidad", C: PoliticaPrivacidad },
  terminos: { titulo: "Términos de uso", C: TerminosUso },
  aviso: { titulo: "Aviso legal y cookies", C: AvisoLegal },
};
export function VentanaLegal({ que, onCerrar }) {
  const x = LEGAL[que] || LEGAL.privacidad;
  return <Ventana titulo={x.titulo} onCerrar={onCerrar} ancho={560}><x.C /></Ventana>;
}
