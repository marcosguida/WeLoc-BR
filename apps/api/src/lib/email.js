import { env } from './env.js';
import { log } from './log.js';

const escapar = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const layout = (titulo, paragrafo, botao, link) => `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head>
<body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#3d4045">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:8px">
<tr><td style="padding:24px 24px 0;font-size:20px;font-weight:bold">WeLoc BR</td></tr>
<tr><td style="padding:16px 24px;font-size:16px;line-height:1.5"><h1 style="font-size:18px;margin:0 0 12px;color:#000">${titulo}</h1><p style="margin:0 0 20px">${paragrafo}</p>
${link ? `<a href="${link}" style="display:inline-block;background:#008254;color:#fff;text-decoration:none;padding:16px;border-radius:2px;text-transform:uppercase;font-size:14px;font-weight:bold">${botao}</a>
<p style="margin:20px 0 0;font-size:13px;color:#64666a;word-break:break-all">Se o botão não funcionar, copie este endereço: ${link}</p>` : ''}
</td></tr>
<tr><td style="padding:0 24px 24px;font-size:12px;color:#64666a">Você recebeu este e-mail porque há uma conta associada a ele no WeLoc BR, em Palmas-TO.</td></tr>
</table></td></tr></table></body></html>`;

const modelos = {
  confirmacao_cadastro: ({ nome, token }) => ({
    assunto: 'Confirme seu e-mail no WeLoc BR',
    html: layout(`Boas-vindas, ${escapar(nome)}!`, 'Confirme seu e-mail para concluir o cadastro. O link vale por 24 horas.',
      'Confirmar e-mail', `${env.APP_URL}/confirmar-email?token=${token}`),
  }),
  redefinicao_senha: ({ nome, token }) => ({
    assunto: 'Redefinição de senha do WeLoc BR',
    html: layout(`Olá, ${escapar(nome)}`, 'Recebemos um pedido para redefinir sua senha. O link vale por 1 hora. Se não foi você, ignore este e-mail.',
      'Criar nova senha', `${env.APP_URL}/redefinir-senha?token=${token}`),
  }),
  convite_equipe: ({ nome, empresa, perfil, token }) => ({
    assunto: `Convite para a equipe de ${empresa} no WeLoc BR`,
    html: layout(`Olá, ${escapar(nome)}`, `Você foi convidado(a) para a equipe de <b>${escapar(empresa)}</b> como ${perfil}. O convite vale por 48 horas.`,
      'Aceitar convite', `${env.APP_URL}/aceitar-convite?token=${token}`),
  }),
  // reserva, pagamento, cancelamento, lembrete e assinatura: o mesmo texto do aviso do sino
  aviso: ({ titulo, mensagem, link }) => ({
    assunto: `${titulo} | WeLoc BR`,
    html: layout(escapar(titulo), escapar(mensagem), 'Ver detalhes', link && `${env.APP_URL}${link}`),
  }),
  empresa_aprovada: ({ empresa }) => ({
    assunto: 'Sua empresa foi aprovada no WeLoc BR',
    html: layout(`${escapar(empresa)} foi aprovada!`, 'Seu período de teste de 14 dias começou. Cadastre seus espaços e comece a receber reservas.',
      'Abrir painel', `${env.APP_URL}/painel`),
  }),
};

/** Nunca lança: falha no e-mail não pode derrubar o fluxo que o disparou. */
export async function enviarEmail(modelo, para, dados) {
  const { assunto, html } = modelos[modelo](dados);
  if (!env.BREVO_API_KEY) {
    if (env.NODE_ENV !== 'test') log.info({ modelo, link: html.match(/href="([^"]+)"/)?.[1] }, 'e-mail não enviado (sem BREVO_API_KEY)');
    return;
  }
  try {
    const resposta = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'WeLoc BR', email: env.EMAIL_REMETENTE }, to: [{ email: para }], subject: assunto, htmlContent: html }),
    });
    if (!resposta.ok) log.error({ modelo, status: resposta.status }, 'falha ao enviar e-mail');
  } catch (erro) {
    log.error({ modelo, erro: erro.message }, 'falha ao enviar e-mail');
  }
}
