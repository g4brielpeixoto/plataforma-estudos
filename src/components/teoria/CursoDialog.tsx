import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Botao, Campo, Dialogo, Entrada, Selecao } from '@/components/ui'
import { useDisciplinas, useSalvarCurso } from '@/hooks/dados'
import { mensagemErro } from '@/lib/utils'
import type { TeoriaCurso } from '@/types'

export function CursoDialog({
  aberto,
  aoMudar,
  editando,
  proximaOrdem,
  aoCriar,
}: {
  aberto: boolean
  aoMudar: (aberto: boolean) => void
  editando?: TeoriaCurso | null
  proximaOrdem: number
  aoCriar?: () => void
}) {
  const { data: disciplinas = [] } = useDisciplinas()
  const salvar = useSalvarCurso()
  const [nome, setNome] = useState('')
  const [disciplinaId, setDisciplinaId] = useState('')
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!aberto) return
    setErro('')
    setNome(editando?.nome ?? '')
    setDisciplinaId(editando?.disciplina_id ?? '')
  }, [aberto, editando])

  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    if (!nome.trim()) return setErro('Dê um nome ao curso.')
    try {
      await salvar.mutateAsync({ id: editando?.id, nome, disciplina_id: disciplinaId || null, ordem: editando ? undefined : proximaOrdem })
      toast.success(editando ? 'Curso atualizado.' : 'Curso criado.')
      aoMudar(false)
      if (!editando) aoCriar?.()
    } catch (err) {
      setErro(mensagemErro(err))
    }
  }

  return (
    <Dialogo aberto={aberto} aoMudar={aoMudar} titulo={editando ? 'Editar curso' : 'Novo curso'} largura="max-w-md">
      <form onSubmit={enviar} className="space-y-5">
        <Campo rotulo="Nome do curso" htmlFor="c-nome" erro={erro}>
          <Entrada id="c-nome" autoFocus value={nome} onChange={(e) => setNome(e.target.value)} maxLength={200} placeholder="Ex.: Direito do Trabalho — TRT 8" />
        </Campo>
        <Campo rotulo="Disciplina (opcional)" htmlFor="c-disc" dica="Só para você saber de qual matéria é.">
          <Selecao id="c-disc" value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)}>
            <option value="">Sem disciplina</option>
            {disciplinas.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nome}
              </option>
            ))}
          </Selecao>
        </Campo>
        <div className="flex justify-end gap-2">
          <Botao type="button" variante="secundario" onClick={() => aoMudar(false)}>
            Cancelar
          </Botao>
          <Botao type="submit" carregando={salvar.isPending}>
            {editando ? 'Salvar' : 'Criar curso'}
          </Botao>
        </div>
      </form>
    </Dialogo>
  )
}
