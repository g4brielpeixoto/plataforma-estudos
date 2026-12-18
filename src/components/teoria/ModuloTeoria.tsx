import { ChevronDown, ChevronRight, ListPlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Botao, Confirmar, Entrada } from '@/components/ui'
import { useExcluirModulo, useSalvarAula, useSalvarModulo } from '@/hooks/dados'
import { progressoDe } from '@/lib/teoria'
import { mensagemErro } from '@/lib/utils'
import type { TeoriaAula, TeoriaModulo, TeoriaParte } from '@/types'
import { AulaTeoria } from './AulaTeoria'
import { BarraTeoria } from './BarraTeoria'
import { ImportarAulasDialog } from './ImportarAulasDialog'
import { NomeDialog } from './NomeDialog'

/** Um módulo do curso: barra própria (todas as partes das aulas dele) e as aulas dentro */
export function ModuloTeoria({
  modulo,
  aulas,
  partesPorAula,
  modulos,
  aberto,
  aoAlternar,
  aulaAberta,
  aoAlternarAula,
  proximaOrdemAula,
}: {
  modulo: TeoriaModulo
  aulas: TeoriaAula[]
  partesPorAula: Map<string, TeoriaParte[]>
  modulos: TeoriaModulo[]
  aberto: boolean
  aoAlternar: () => void
  aulaAberta: (id: string) => boolean
  aoAlternarAula: (id: string) => void
  proximaOrdemAula: number
}) {
  const progresso = progressoDe(aulas.flatMap((a) => partesPorAula.get(a.id) ?? []))
  const salvarModulo = useSalvarModulo()
  const excluirModulo = useExcluirModulo()
  const salvarAula = useSalvarAula()
  const [editando, setEditando] = useState(false)
  const [excluindo, setExcluindo] = useState(false)
  const [importando, setImportando] = useState(false)
  const [nova, setNova] = useState('')
  const erro = (e: unknown) => toast.error(mensagemErro(e))

  const adicionarAula = async (e: FormEvent) => {
    e.preventDefault()
    if (!nova.trim()) return
    try {
      await salvarAula.mutateAsync({ curso_id: modulo.curso_id, modulo_id: modulo.id, nome: nova, ordem: proximaOrdemAula })
      setNova('')
    } catch (err) {
      erro(err)
    }
  }

  return (
    <section className="rounded-3xl border border-linha bg-superficie-2/60 p-2 sm:p-3">
      <div className="flex items-center gap-2 p-2 sm:gap-3 sm:px-3">
        <button
          type="button"
          onClick={aoAlternar}
          aria-expanded={aberto}
          aria-label={aberto ? `Recolher ${modulo.nome}` : `Abrir ${modulo.nome}`}
          className="grid size-9 shrink-0 place-items-center rounded-lg text-tinta-suave hover:bg-nevoa/60"
        >
          {aberto ? <ChevronDown className="size-5" aria-hidden /> : <ChevronRight className="size-5" aria-hidden />}
        </button>
        <div className="grid min-w-0 flex-1 grid-cols-1 gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-center">
          <button type="button" onClick={aoAlternar} className="text-left text-lg font-medium break-words text-tinta sm:truncate" title={modulo.nome}>
            {modulo.nome}
            <span className="ml-2 text-sm font-normal text-tinta-suave">
              {aulas.length} {aulas.length === 1 ? 'aula' : 'aulas'}
            </span>
          </button>
          <BarraTeoria progresso={progresso} rotulo={`Progresso do ${modulo.nome}`} />
        </div>
        <div className="flex shrink-0 items-center">
          <Botao variante="fantasma" tamanho="icone" aria-label={`Renomear ${modulo.nome}`} onClick={() => setEditando(true)}>
            <Pencil className="size-4" aria-hidden />
          </Botao>
          <Botao variante="fantasma" tamanho="icone" aria-label={`Excluir ${modulo.nome}`} onClick={() => setExcluindo(true)}>
            <Trash2 className="size-4" aria-hidden />
          </Botao>
        </div>
      </div>

      {aberto && (
        <div className="mt-1 space-y-2.5 px-0 sm:px-1">
          {aulas.map((a) => (
            <AulaTeoria key={a.id} aula={a} partes={partesPorAula.get(a.id) ?? []} modulos={modulos} aberta={aulaAberta(a.id)} aoAlternar={() => aoAlternarAula(a.id)} />
          ))}
          <form onSubmit={adicionarAula} className="flex gap-2 px-1 pb-1">
            <Entrada
              value={nova}
              onChange={(e) => setNova(e.target.value)}
              maxLength={200}
              className="h-9"
              placeholder="Nova aula neste módulo"
              aria-label={`Nova aula em ${modulo.nome}`}
            />
            <Botao type="submit" variante="secundario" tamanho="sm" className="h-9" disabled={!nova.trim()} carregando={salvarAula.isPending}>
              <Plus className="size-4" aria-hidden /> Adicionar aula
            </Botao>
            <Botao type="button" variante="secundario" tamanho="sm" className="h-9" onClick={() => setImportando(true)}>
              <ListPlus className="size-4" aria-hidden /> Importar aulas
            </Botao>
          </form>
        </div>
      )}

      <ImportarAulasDialog aberto={importando} aoMudar={setImportando} cursoId={modulo.curso_id} ordemAula={proximaOrdemAula} ordemModulo={0} modulo={{ id: modulo.id, nome: modulo.nome }} />
      <NomeDialog
        aberto={editando}
        aoMudar={setEditando}
        titulo="Renomear módulo"
        rotulo="Nome do módulo"
        nomeInicial={modulo.nome}
        carregando={salvarModulo.isPending}
        aoSalvar={async (nome) => {
          try {
            await salvarModulo.mutateAsync({ id: modulo.id, curso_id: modulo.curso_id, nome })
            setEditando(false)
          } catch (e) {
            erro(e)
          }
        }}
      />
      <Confirmar
        aberto={excluindo}
        aoMudar={setExcluindo}
        titulo="Excluir módulo"
        texto={`Excluir "${modulo.nome}" com ${aulas.length} ${aulas.length === 1 ? 'aula' : 'aulas'} e ${progresso.total} partes? Não dá para desfazer.`}
        textoBotao="Excluir módulo"
        carregando={excluirModulo.isPending}
        aoConfirmar={() => excluirModulo.mutate(modulo.id, { onSuccess: () => setExcluindo(false), onError: erro })}
      />
    </section>
  )
}
