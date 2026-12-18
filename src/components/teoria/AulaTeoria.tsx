import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Botao, Confirmar, Entrada } from '@/components/ui'
import { useExcluirAula, useExcluirParte, useMarcarPartes, useSalvarAula, useSalvarParte } from '@/hooks/dados'
import { duracaoRelogio, progressoDe, separarDuracao } from '@/lib/teoria'
import { cn, mensagemErro } from '@/lib/utils'
import type { TeoriaAula, TeoriaModulo, TeoriaParte } from '@/types'
import { BarraTeoria } from './BarraTeoria'
import { NomeDialog } from './NomeDialog'

/** Uma aula do curso: barra própria, check que marca todas as partes, e a lista de partes (2.1, 2.2…) */
export function AulaTeoria({ aula, partes, modulos, aberta, aoAlternar }: { aula: TeoriaAula; partes: TeoriaParte[]; modulos: TeoriaModulo[]; aberta: boolean; aoAlternar: () => void }) {
  const progresso = progressoDe(partes)
  const marcar = useMarcarPartes()
  const salvarAula = useSalvarAula()
  const excluirAula = useExcluirAula()
  const salvarParte = useSalvarParte()
  const excluirParte = useExcluirParte()

  const [renomeando, setRenomeando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [editandoParte, setEditandoParte] = useState<TeoriaParte | null>(null)
  const [excluindoParte, setExcluindoParte] = useState<TeoriaParte | null>(null)
  const [nova, setNova] = useState('')

  const todas = progresso.total > 0 && progresso.assistidas === progresso.total
  const algumas = progresso.assistidas > 0 && !todas
  const caixa = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (caixa.current) caixa.current.indeterminate = algumas
  }, [algumas])

  const erro = (e: unknown) => toast.error(mensagemErro(e))

  const alternarTodas = () =>
    marcar.mutate(
      { ids: partes.filter((p) => p.assistida === todas).map((p) => p.id), assistida: !todas },
      { onError: erro },
    )

  const adicionar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nova.trim()) return
    const { nome, duracao_segundos } = separarDuracao(nova.trim())
    try {
      await salvarParte.mutateAsync({ aula_id: aula.id, nome, duracao_segundos, ordem: partes.reduce((m, p) => Math.max(m, p.ordem + 1), 0) })
      setNova('')
    } catch (err) {
      erro(err)
    }
  }

  return (
    <section className={cn('rounded-2xl border border-linha/70 bg-superficie', todas && 'bg-visto-fundo')}>
      <div className="flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
        <button
          type="button"
          onClick={aoAlternar}
          aria-expanded={aberta}
          aria-label={aberta ? `Recolher ${aula.nome}` : `Abrir ${aula.nome}`}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-tinta-suave hover:bg-nevoa/60"
        >
          {aberta ? <ChevronDown className="size-5" aria-hidden /> : <ChevronRight className="size-5" aria-hidden />}
        </button>
        <input
          ref={caixa}
          type="checkbox"
          className="visto shrink-0"
          checked={todas}
          disabled={progresso.total === 0}
          onChange={alternarTodas}
          aria-label={todas ? `Desmarcar todas as partes de ${aula.nome}` : `Marcar todas as partes de ${aula.nome} como assistidas`}
        />
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] md:items-center">
          <button type="button" onClick={aoAlternar} className="break-words text-left font-medium text-tinta sm:truncate" title={aula.nome}>
            {aula.nome}
          </button>
          <BarraTeoria progresso={progresso} rotulo={`Progresso de ${aula.nome}`} />
        </div>
        <div className="flex shrink-0 items-center">
          <Botao variante="fantasma" tamanho="icone" aria-label={`Editar ${aula.nome}`} onClick={() => setRenomeando(true)}>
            <Pencil className="size-4" aria-hidden />
          </Botao>
          <Botao variante="fantasma" tamanho="icone" aria-label={`Excluir ${aula.nome}`} onClick={() => setExcluindo(true)}>
            <Trash2 className="size-4" aria-hidden />
          </Botao>
        </div>
      </div>

      {aberta && (
        <div className="border-t border-linha/60 px-3 pt-2 pb-3 sm:px-4">
          <ul>
            {partes.map((p) => (
              <li key={p.id} className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-nevoa/40', p.assistida && 'bg-visto-fundo hover:bg-visto-fundo')}>
                <input
                  type="checkbox"
                  className="visto shrink-0"
                  checked={p.assistida}
                  onChange={() => marcar.mutate({ ids: [p.id], assistida: !p.assistida }, { onError: erro })}
                  aria-label={p.assistida ? `Desmarcar ${p.nome}` : `Marcar ${p.nome} como assistida`}
                />
                <span className="min-w-0 flex-1 break-words text-[15px] text-tinta">{p.nome}</span>
                {p.duracao_segundos ? <span className="numeros shrink-0 text-sm text-tinta-suave">{duracaoRelogio(p.duracao_segundos)}</span> : null}
                <Botao variante="fantasma" tamanho="icone" className="size-8" aria-label={`Editar ${p.nome}`} onClick={() => setEditandoParte(p)}>
                  <Pencil className="size-3.5" aria-hidden />
                </Botao>
              </li>
            ))}
          </ul>
          <form onSubmit={adicionar} className="mt-2 flex gap-2">
            <Entrada
              value={nova}
              onChange={(e) => setNova(e.target.value)}
              maxLength={200}
              className="h-9"
              placeholder="Nova parte (ex.: 2.3 Prescrição | 25:30)"
              aria-label={`Nova parte em ${aula.nome}`}
            />
            <Botao type="submit" variante="secundario" tamanho="sm" className="h-9" disabled={!nova.trim()} carregando={salvarParte.isPending}>
              <Plus className="size-4" aria-hidden /> Adicionar
            </Botao>
          </form>
        </div>
      )}

      <NomeDialog
        aberto={renomeando}
        aoMudar={setRenomeando}
        titulo="Editar aula"
        rotulo="Nome da aula"
        nomeInicial={aula.nome}
        selecao={
          modulos.length > 0
            ? { rotulo: 'Módulo', valor: aula.modulo_id ?? '', vazio: 'Sem módulo', opcoes: modulos.map((m) => ({ valor: m.id, rotulo: m.nome })) }
            : undefined
        }
        carregando={salvarAula.isPending}
        aoSalvar={async (nome, _duracao, escolha) => {
          try {
            await salvarAula.mutateAsync({ id: aula.id, curso_id: aula.curso_id, nome, ...(modulos.length > 0 ? { modulo_id: escolha || null } : {}) })
            setRenomeando(false)
          } catch (e) {
            erro(e)
          }
        }}
      />
      <NomeDialog
        aberto={editandoParte !== null}
        aoMudar={(v) => !v && setEditandoParte(null)}
        titulo="Editar parte"
        rotulo="Nome da parte"
        nomeInicial={editandoParte?.nome ?? ''}
        comDuracao
        duracaoInicial={editandoParte?.duracao_segundos}
        carregando={salvarParte.isPending}
        aoExcluir={() => {
          setExcluindoParte(editandoParte)
          setEditandoParte(null)
        }}
        aoSalvar={async (nome, duracao) => {
          if (!editandoParte) return
          try {
            await salvarParte.mutateAsync({ id: editandoParte.id, aula_id: aula.id, nome, duracao_segundos: duracao })
            setEditandoParte(null)
          } catch (e) {
            erro(e)
          }
        }}
      />
      <Confirmar
        aberto={excluindo}
        aoMudar={setExcluindo}
        titulo="Excluir aula"
        texto={`Excluir "${aula.nome}" e as ${progresso.total} partes dela? Não dá para desfazer.`}
        textoBotao="Excluir aula"
        carregando={excluirAula.isPending}
        aoConfirmar={() => excluirAula.mutate(aula.id, { onSuccess: () => setExcluindo(false), onError: erro })}
      />
      <Confirmar
        aberto={excluindoParte !== null}
        aoMudar={(v) => !v && setExcluindoParte(null)}
        titulo="Excluir parte"
        texto={`Excluir "${excluindoParte?.nome ?? ''}"? Não dá para desfazer.`}
        textoBotao="Excluir parte"
        carregando={excluirParte.isPending}
        aoConfirmar={() => excluindoParte && excluirParte.mutate(excluindoParte.id, { onSuccess: () => setExcluindoParte(null), onError: erro })}
      />
    </section>
  )
}
