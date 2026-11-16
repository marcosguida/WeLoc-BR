import { useState } from 'react';
import { api, useApi } from '../api.js';
import { Alerta } from './Formulario.jsx';
import { Seletor } from './Seletor.jsx';
import { dataCurta } from '../formatos.js';

export const TIPO_DOC = {
  cartao_cnpj: 'Cartão CNPJ', contrato_social: 'Contrato social', comprovante_endereco: 'Comprovante de endereço',
  documento_responsavel: 'Documento do responsável', alvara: 'Alvará de funcionamento', outro: 'Outro documento',
};
export const SELO_DOC = { pendente: ['Em análise', 'selo-aviso'], aprovado: ['Aprovado', 'selo-ok'], recusado: ['Recusado', 'selo-erro'] };

/** Abre o arquivo num link temporário gerado pela API (o bucket é privado). */
export const abrirDocumento = (caminho) => api(caminho).then((r) => window.open(r.data.url, '_blank', 'noopener'));

/** Documentos da empresa (gestor): envio para o armazenamento privado e acompanhamento da análise. */
export function DocumentosEmpresa() {
  const { dados, recarregar } = useApi('/empresa/documentos');
  const [tipo, setTipo] = useState('cartao_cnpj');
  const [estado, setEstado] = useState({ enviando: false, erro: null });

  async function enviar(ev) {
    const arquivo = ev.target.files[0];
    ev.target.value = '';
    if (!arquivo) return;
    setEstado({ enviando: true, erro: null });
    try {
      if (arquivo.size > 10 * 1024 * 1024) throw new Error('O arquivo passa de 10 MB.');
      const tipo_arquivo = ['application/pdf', 'image/png'].includes(arquivo.type) ? arquivo.type : 'image/jpeg';
      const { data } = await api('/empresa/documentos/url-upload', { metodo: 'POST', corpo: { tipo_arquivo } });
      const up = await fetch(data.url, { method: 'PUT', headers: { 'content-type': data.content_type }, body: arquivo });
      if (!up.ok) throw new Error('Não foi possível enviar o arquivo. Tente de novo.');
      await api('/empresa/documentos', { metodo: 'POST', corpo: { tipo, caminho: data.caminho, nome_arquivo: arquivo.name.slice(0, 150) } });
      setEstado({ enviando: false, erro: null });
      recarregar();
    } catch (e) { setEstado({ enviando: false, erro: e.message }); }
  }
  const remover = (id) => api(`/empresa/documentos/${id}`, { metodo: 'DELETE' }).then(recarregar, (e) => setEstado({ enviando: false, erro: e.message }));

  return (
    <section className="painel-cartao mt-3" style={{ maxWidth: 760 }}>
      <h2 className="h6">Documentos da empresa</h2>
      <p className="small apagado">Envie o cartão CNPJ e os demais documentos para a equipe conferir. PDF, JPG ou PNG, até 10 MB. Só a equipe do WeLoc vê os arquivos.</p>
      <div className="d-flex gap-2 flex-wrap align-items-center mb-3">
        <div style={{ width: 260 }}><Seletor value={tipo} onChange={setTipo} aria-label="Tipo do documento" opcoes={Object.entries(TIPO_DOC).map(([valor, rotulo]) => ({ valor, rotulo }))} /></div>
        <label className={`btn btn-primary m-0${estado.enviando ? ' disabled' : ''}`}>
          {estado.enviando ? 'Enviando…' : 'Escolher arquivo'}
          <input type="file" accept="application/pdf,image/jpeg,image/png" hidden onChange={enviar} disabled={estado.enviando} />
        </label>
      </div>
      <Alerta>{estado.erro}</Alerta>
      {dados?.length === 0 && <p className="small apagado m-0">Nenhum documento enviado.</p>}
      <ul className="lista-painel compacta">
        {dados?.map((d) => (
          <li key={d.id}>
            <div className="flex-grow-1">
              <div className="fw-semibold text-dark small">{TIPO_DOC[d.tipo]} <span className={`selo ${SELO_DOC[d.status][1]}`}>{SELO_DOC[d.status][0]}</span></div>
              <div className="small apagado">{d.nome_arquivo} · enviado {dataCurta(d.criado_em)}</div>
              {d.status === 'recusado' && d.observacao && <div className="small text-danger">Motivo: {d.observacao}</div>}
            </div>
            <button type="button" className="btn btn-sm btn-contorno" onClick={() => abrirDocumento(`/empresa/documentos/${d.id}/arquivo`).catch((e) => setEstado({ enviando: false, erro: e.message }))}>Abrir</button>
            {d.status !== 'aprovado' && <button type="button" className="btn btn-sm btn-perigo" onClick={() => remover(d.id)}>Remover</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
