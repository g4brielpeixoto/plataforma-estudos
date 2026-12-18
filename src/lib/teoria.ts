import type { TeoriaParte } from '@/types'
import { normalizar } from './utils'

/*
  Regras da Teoria: progresso de uma aula/curso, cor da barra (vermelho → amarelo → verde),
  leitura de duração ("25:30", "1:02:30", "25min", "1h30") e importação em lote de aulas e partes.
*/

export interface ProgressoTeoria {
  total: number
  assistidas: number
  /** 0 a 100, inteiro; null quando não há partes */
  pct: number | null
  /** soma das durações das partes que têm duração */
  segundosTotal: number
  segundosAssistidos: number
  /** todas as partes têm duração (aí o tempo é exato) */
  duracaoCompleta: boolean
}

/** Progresso pelo número de partes assistidas (a duração é só informação) */
export function progressoDe(partes: Pick<TeoriaParte, 'assistida' | 'duracao_segundos'>[]): ProgressoTeoria {
  const total = partes.length
  const assistidas = partes.filter((p) => p.assistida).length
  let segundosTotal = 0
  let segundosAssistidos = 0
  for (const p of partes) {
    const s = p.duracao_segundos ?? 0
    segundosTotal += s
    if (p.assistida) segundosAssistidos += s
  }
  return {
    total,
    assistidas,
    pct: total === 0 ? null : Math.round((assistidas / total) * 100),
    segundosTotal,
    segundosAssistidos,
    duracaoCompleta: total > 0 && partes.every((p) => (p.duracao_segundos ?? 0) > 0),
  }
}

/**
 * Cor da barra pela porcentagem: 0% vermelho, 50% amarelo, 100% verde, com a mistura no meio.
 * Usa os tokens (o escuro acompanha o tema).
 */
export function corProgresso(pct: number | null): string {
  const v = Math.max(0, Math.min(100, pct ?? 0))
  if (v <= 50) return `color-mix(in oklab, var(--c-prog-medio) ${Math.round((v / 50) * 100)}%, var(--c-ruim))`
  return `color-mix(in oklab, var(--c-visto) ${Math.round(((v - 50) / 50) * 100)}%, var(--c-prog-medio))`
}

/**
 * Lê uma duração: "25:30" (min:s), "1:02:30" (h:min:s), "25min", "1h30", "1h", "90s".
 * Devolve segundos, ou null se não entender.
 */
export function lerDuracao(texto: string): number | null {
  const t = texto.trim().toLowerCase().replace(/\s+/g, '')
  if (!t) return null
  let m = t.match(/^(\d{1,2}):(\d{2}):(\d{2})$/)
  if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3]
  m = t.match(/^(\d{1,3}):(\d{2})$/)
  if (m) return +m[1] * 60 + +m[2]
  m = t.match(/^(?:(\d{1,2})h)?(?:(\d{1,3})(?:min|m)?)?$/)
  if (m && (m[1] || m[2])) {
    const h = m[1] ? +m[1] : 0
    // "1h30" → 30 min; "25min"/"25m" → 25 min; "25" sozinho não vale (pode ser qualquer coisa)
    if (!m[1] && !/(min|m)$/.test(t)) return null
    return h * 3600 + (m[2] ? +m[2] : 0) * 60
  }
  m = t.match(/^(\d{1,5})s$/)
  if (m) return +m[1]
  return null
}

/** 1530 → "25:30"; 3750 → "1:02:30" */
export function duracaoRelogio(segundos: number): string {
  const s = Math.max(0, Math.round(segundos))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const dois = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${dois(m)}:${dois(s % 60)}` : `${m}:${dois(s % 60)}`
}

export interface PartePrevia {
  nome: string
  duracao_segundos: number | null
}

export interface AulaPrevia {
  nome: string
  partes: PartePrevia[]
}

/** Separa a duração do fim da linha: "2.1 Introdução | 25:30", "2.1 Introdução (25:30)", "2.1 Introdução - 25min" */
export function separarDuracao(linha: string): PartePrevia {
  const ate = linha.match(/^(.*?)(?:\s+-\s+|\s*[|([–]\s*)([0-9a-z:]+)\s*[)\]]?\s*$/i)
  if (ate) {
    const d = lerDuracao(ate[2])
    if (d !== null && ate[1].trim()) return { nome: ate[1].trim(), duracao_segundos: d }
  }
  return { nome: linha.trim(), duracao_segundos: null }
}

/**
 * Linha que começa com # é uma aula; as linhas seguintes são as partes dela.
 * Duração opcional no fim da parte. Linhas repetidas na mesma aula são ignoradas.
 * Partes antes da primeira aula vão para uma aula chamada `padrao`.
 */
export function analisarAulas(texto: string, padrao = 'Aula 1'): AulaPrevia[] {
  const aulas: AulaPrevia[] = []
  let atual: AulaPrevia | null = null
  let vistos = new Set<string>()
  for (const bruta of texto.split(/\r?\n/)) {
    const titulo = bruta.match(/^\s*#+\s*(.*)$/)
    if (titulo) {
      const nome = titulo[1].replace(/\s+/g, ' ').trim()
      if (nome) {
        atual = { nome, partes: [] }
        aulas.push(atual)
        vistos = new Set()
      }
      continue
    }
    const linha = bruta.replace(/\t/g, ' ').replace(/^\s*[-•*–▪◦·]\s+/, '').replace(/\s+/g, ' ').trim()
    if (!linha) continue
    if (!atual) {
      atual = { nome: padrao, partes: [] }
      aulas.push(atual)
      vistos = new Set()
    }
    const parte = separarDuracao(linha)
    const chave = normalizar(parte.nome)
    if (vistos.has(chave)) continue
    vistos.add(chave)
    atual.partes.push(parte)
  }
  return aulas
}

export interface ModuloPrevio {
  /** null = aulas sem módulo */
  nome: string | null
  aulas: AulaPrevia[]
}

/**
 * Importação do curso inteiro. Se alguma linha começa com ## , então # é o módulo e ## é a aula;
 * senão (formato antigo) # é a aula e não há módulos. As linhas sem # são partes da aula de cima
 * (partes soltas logo abaixo de um módulo vão para uma aula "Aula 1" dele).
 */
export function analisarCurso(texto: string): ModuloPrevio[] {
  if (!/^\s*##\s*\S/m.test(texto)) {
    const aulas = analisarAulas(texto)
    return aulas.length ? [{ nome: null, aulas }] : []
  }
  const modulos: ModuloPrevio[] = []
  let modulo: ModuloPrevio | null = null
  let blocos: string[] = []
  const fechar = () => {
    if (modulo) {
      // dentro do módulo, o texto vira o formato simples: # aula, linhas = partes
      modulo.aulas = analisarAulas(blocos.join('\n'))
      if (modulo.aulas.length) modulos.push(modulo)
    }
    blocos = []
  }
  for (const bruta of texto.split(/\r?\n/)) {
    const t = bruta.match(/^\s*(#+)\s*(.*)$/)
    if (t && t[1].length === 1) {
      fechar()
      const nome = t[2].replace(/\s+/g, ' ').trim()
      modulo = nome ? { nome, aulas: [] } : null
      continue
    }
    if (!modulo) {
      // linhas antes do primeiro módulo ficam sem módulo
      modulo = { nome: null, aulas: [] }
    }
    blocos.push(t ? `# ${t[2]}` : bruta)
  }
  fechar()
  return modulos
}
