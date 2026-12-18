import { useEffect, useState, type FormEvent } from 'react'
import { Botao, Campo, Dialogo, Entrada, Selecao } from '@/components/ui'
import { duracaoRelogio, lerDuracao } from '@/lib/teoria'

/** Renomear uma aula, ou editar nome e duração de uma parte (e excluir) */
export function NomeDialog({
  aberto,
  aoMudar,
  titulo,
  rotulo,
  nomeInicial,
  comDuracao,
  duracaoInicial,
  selecao,
  aoSalvar,
  aoExcluir,
  carregando,
}: {
  aberto: boolean
  aoMudar: (aberto: boolean) => void
  titulo: string
  rotulo: string
  nomeInicial: string
  comDuracao?: boolean
  duracaoInicial?: number | null
  /** lista para escolher (ex.: o módulo da aula); '' = nenhum */
  selecao?: { rotulo: string; valor: string; vazio: string; opcoes: { valor: string; rotulo: string }[] }
  aoSalvar: (nome: string, duracao: number | null, escolha: string) => Promise<void> | void
  aoExcluir?: () => void
  carregando?: boolean
}) {
  const [nome, setNome] = useState('')
  const [duracao, setDuracao] = useState('')
  const [erro, setErro] = useState('')
  const [escolha, setEscolha] = useState('')

  useEffect(() => {
    if (!aberto) return
    setErro('')
    setNome(nomeInicial)
    setEscolha(selecao?.valor ?? '')
    setDuracao(duracaoInicial ? duracaoRelogio(duracaoInicial) : '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, nomeInicial, duracaoInicial])

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nome.trim()) return setErro('Escreva um nome.')
    let seg: number | null = null
    if (comDuracao && duracao.trim()) {
      seg = lerDuracao(duracao)
      if (seg === null || seg < 1 || seg > 86400) return setErro('Não entendi a duração. Use 25:30, 1:02:30 ou 25min.')
    }
    await aoSalvar(nome.trim(), seg, escolha)
  }

  return (
    <Dialogo aberto={aberto} aoMudar={aoMudar} titulo={titulo} largura="max-w-md">
      <form onSubmit={enviar} className="space-y-5">
        <Campo rotulo={rotulo} htmlFor="n-nome" erro={comDuracao ? undefined : erro}>
          <Entrada id="n-nome" autoFocus value={nome} onChange={(e) => setNome(e.target.value)} maxLength={200} />
        </Campo>
        {selecao && (
          <Campo rotulo={selecao.rotulo} htmlFor="n-sel">
            <Selecao id="n-sel" value={escolha} onChange={(e) => setEscolha(e.target.value)}>
              <option value="">{selecao.vazio}</option>
              {selecao.opcoes.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </Selecao>
          </Campo>
        )}
        {comDuracao && (
          <Campo rotulo="Duração (opcional)" htmlFor="n-dur" dica="Ex.: 25:30, 1:02:30 ou 25min." erro={erro}>
            <Entrada id="n-dur" value={duracao} onChange={(e) => setDuracao(e.target.value)} inputMode="text" placeholder="25:30" />
          </Campo>
        )}
        <div className="flex items-center justify-between gap-2">
          {aoExcluir ? (
            <Botao type="button" variante="fantasma" className="text-ruim hover:text-ruim" onClick={aoExcluir}>
              Excluir
            </Botao>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Botao type="button" variante="secundario" onClick={() => aoMudar(false)}>
              Cancelar
            </Botao>
            <Botao type="submit" carregando={carregando}>
              Salvar
            </Botao>
          </div>
        </div>
      </form>
    </Dialogo>
  )
}
