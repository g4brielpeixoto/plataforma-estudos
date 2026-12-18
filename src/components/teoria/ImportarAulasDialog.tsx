import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AreaTexto, Botao, Dialogo } from '@/components/ui'
import { useImportarAulas } from '@/hooks/dados'
import { analisarAulas } from '@/lib/teoria'
import { mensagemErro } from '@/lib/utils'

const EXEMPLO = `# Aula 1 - Princípios
1.1 Introdução | 25:30
1.2 Princípios do Direito do Trabalho | 40:10
# Aula 2 - Contrato de trabalho
2.1 Conceito e requisitos | 32:00
2.2 Sujeitos do contrato
2.3 Alteração do contrato (18:45)`

/** Cola a lista do curso: linha com # é uma aula; as de baixo são as partes (duração opcional no fim) */
export function ImportarAulasDialog({
  aberto,
  aoMudar,
  cursoId,
  ordemInicial,
}: {
  aberto: boolean
  aoMudar: (aberto: boolean) => void
  cursoId: string
  ordemInicial: number
}) {
  const [texto, setTexto] = useState('')
  const importar = useImportarAulas()
  const aulas = useMemo(() => analisarAulas(texto), [texto])
  const totalPartes = aulas.reduce((s, a) => s + a.partes.length, 0)

  const enviar = async () => {
    try {
      await importar.mutateAsync({ curso_id: cursoId, aulas, ordemInicial })
      toast.success(`${aulas.length} ${aulas.length === 1 ? 'aula' : 'aulas'} e ${totalPartes} ${totalPartes === 1 ? 'parte' : 'partes'} adicionadas.`)
      setTexto('')
      aoMudar(false)
    } catch (e) {
      toast.error(`Não deu para importar. ${mensagemErro(e)}`)
    }
  }

  return (
    <Dialogo
      aberto={aberto}
      aoMudar={aoMudar}
      titulo="Importar aulas"
      descricao="Linha com # é uma aula; as linhas de baixo são as partes dela. A duração no fim é opcional (25:30, 1:02:30 ou 25min)."
      largura="max-w-2xl"
    >
      <AreaTexto
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={10}
        placeholder={EXEMPLO}
        aria-label="Lista de aulas e partes"
        className="font-mono text-sm"
      />
      <p className="mt-3 text-sm text-tinta-suave" aria-live="polite">
        {aulas.length === 0 ? 'Cole a lista para ver a prévia.' : `${aulas.length} ${aulas.length === 1 ? 'aula' : 'aulas'} · ${totalPartes} ${totalPartes === 1 ? 'parte' : 'partes'}`}
      </p>
      {aulas.length > 0 && (
        <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-sm text-tinta-suave">
          {aulas.map((a, i) => (
            <li key={i}>
              <span className="font-medium text-tinta">{a.nome}</span> — {a.partes.length} {a.partes.length === 1 ? 'parte' : 'partes'}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Botao variante="secundario" onClick={() => aoMudar(false)}>
          Cancelar
        </Botao>
        <Botao onClick={enviar} disabled={aulas.length === 0} carregando={importar.isPending}>
          Importar
        </Botao>
      </div>
    </Dialogo>
  )
}
