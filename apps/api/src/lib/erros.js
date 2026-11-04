export class ErroApi extends Error {
  constructor(status, codigo, mensagem, detalhes) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

export const naoEncontrado = (oque = 'Recurso') => new ErroApi(404, 'nao_encontrado', `${oque} não encontrado`);
export const proibido = (mensagem = 'Acesso negado') => new ErroApi(403, 'proibido', mensagem);
export const conflito = (codigo, mensagem) => new ErroApi(409, codigo, mensagem);
export const invalido = (codigo, mensagem, detalhes) => new ErroApi(422, codigo, mensagem, detalhes);
