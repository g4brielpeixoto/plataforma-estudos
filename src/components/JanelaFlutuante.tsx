import { BellOff, Pause, PictureInPicture2, Play, X } from 'lucide-react'
import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { useDisciplinas, useTopicos } from '@/hooks/dados'
import { mostrador, useCronometro, type Cronometro } from '@/hooks/useCronometro'
import { cn, formatarRelogio } from '@/lib/utils'

/*
  Cronômetro em janela flutuante (picture-in-picture), por cima de outros apps e abas.
  - Chrome/Edge no computador: Document Picture-in-Picture, uma janelinha com HTML de verdade
    (tempo, estado, assunto, iniciar/pausar e parar alarme), renderizada aqui por portal.
  - Safari (iPhone/iPad/Mac) e Chrome no Android: o vídeo picture-in-picture. O relógio é desenhado
    num canvas que vira vídeo; os botões de tocar/pausar do sistema iniciam e pausam o cronômetro.
    Com o navegador em segundo plano o sistema pode congelar a página, e o tempo da janelinha para
    de andar até voltar (a contagem certa continua, porque o tempo vem do relógio do aparelho).
  Fica no nível da área logada, para a janela continuar aberta ao trocar de tela.
*/

type Tipo = 'documento' | 'video' | null

interface DocumentPiP {
  requestWindow(opcoes?: { width?: number; height?: number }): Promise<Window>
  window: Window | null
}

const docPip = (): DocumentPiP | undefined => (window as unknown as { documentPictureInPicture?: DocumentPiP }).documentPictureInPicture

function tipoSuportado(): Tipo {
  if (typeof window === 'undefined') return null
  if (docPip() && window.isSecureContext) return 'documento'
  const v = document.createElement('video') as HTMLVideoElement & { webkitSupportsPresentationMode?: (m: string) => boolean }
  const temCanvasStream = typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype
  const temPip = document.pictureInPictureEnabled || typeof v.webkitSupportsPresentationMode === 'function'
  return temCanvasStream && temPip ? 'video' : null
}

interface ContextoJanela {
  suportado: boolean
  aberta: boolean
  alternar: () => void
}

const Contexto = createContext<ContextoJanela>({ suportado: false, aberta: false, alternar: () => {} })

export const useJanelaFlutuante = () => useContext(Contexto)

/** O que a janelinha mostra: tempo, estado e "Disciplina · Tópico" */
function useConteudo(c: Cronometro) {
  const disciplinas = useDisciplinas()
  const topicos = useTopicos()
  const m = mostrador(c)
  const r = formatarRelogio(m.exibidoMs)
  const tempo = r.segundos ? `${r.principal}:${r.segundos}` : r.principal
  const d = (disciplinas.data ?? []).find((x) => x.id === c.disciplinaId)
  const t = c.topicoId ? (topicos.data ?? []).find((x) => x.id === c.topicoId) : undefined
  const assunto = d ? (t ? `${d.nome} · ${t.nome}` : d.nome) : ''
  return { ...m, tempo, assunto }
}

export function JanelaFlutuanteProvider({ children }: { children: ReactNode }) {
  const c = useCronometro()
  const [tipo] = useState<Tipo>(tipoSuportado)
  const [janelaDoc, setJanelaDoc] = useState<Window | null>(null)
  const [videoAberto, setVideoAberto] = useState(false)
  const video = useRef<HTMLVideoElement | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const conteudo = useConteudo(c)
  const conteudoRef = useRef(conteudo)
  conteudoRef.current = conteudo
  const cRef = useRef(c)
  cRef.current = c

  const abrirDocumento = useCallback(async () => {
    const api = docPip()
    if (!api) return
    const w = await api.requestWindow({ width: 320, height: 168 })
    // leva o CSS do app (Tailwind, fontes) e o tema para a janelinha
    for (const folha of [...document.styleSheets]) {
      try {
        const estilo = w.document.createElement('style')
        estilo.textContent = [...folha.cssRules].map((r) => r.cssText).join('\n')
        w.document.head.appendChild(estilo)
      } catch {
        if (folha.href) {
          const link = w.document.createElement('link')
          link.rel = 'stylesheet'
          link.href = folha.href
          w.document.head.appendChild(link)
        }
      }
    }
    w.document.documentElement.className = document.documentElement.className
    w.document.title = 'Cronômetro · Aprovi'
    w.addEventListener('pagehide', () => setJanelaDoc(null))
    setJanelaDoc(w)
  }, [])

  // vídeo picture-in-picture: canvas → vídeo, preparado só quando for abrir
  const prepararVideo = useCallback(() => {
    if (video.current) return video.current
    const cv = document.createElement('canvas')
    cv.width = 640
    cv.height = 360
    canvas.current = cv
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.autoplay = true
    v.setAttribute('playsinline', '')
    // precisa estar no documento (Safari), mas fora da vista
    Object.assign(v.style, { position: 'fixed', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none', left: '0', bottom: '0' })
    document.body.appendChild(v)
    v.srcObject = cv.captureStream(4)
    v.addEventListener('leavepictureinpicture', () => setVideoAberto(false))
    v.addEventListener('webkitpresentationmodechanged', () => {
      const modo = (v as HTMLVideoElement & { webkitPresentationMode?: string }).webkitPresentationMode
      setVideoAberto(modo === 'picture-in-picture')
    })
    video.current = v
    return v
  }, [])

  const abrirVideo = useCallback(async () => {
    const v = prepararVideo()
    desenhar(canvas.current, cRef.current, conteudoRef.current)
    const pv = v as HTMLVideoElement & { webkitSetPresentationMode?: (m: string) => void }
    // no Safari a troca precisa acontecer dentro do toque: sem esperar o play
    if (!document.pictureInPictureEnabled && pv.webkitSetPresentationMode) {
      void v.play().catch(() => {})
      pv.webkitSetPresentationMode('picture-in-picture')
      setVideoAberto(true)
      return
    }
    await v.play()
    if (v.readyState < 1) await new Promise((ok) => v.addEventListener('loadedmetadata', ok, { once: true }))
    await v.requestPictureInPicture()
    setVideoAberto(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepararVideo])

  const fechar = useCallback(() => {
    janelaDoc?.close()
    setJanelaDoc(null)
    if (document.pictureInPictureElement) void document.exitPictureInPicture().catch(() => {})
    const pv = video.current as (HTMLVideoElement & { webkitSetPresentationMode?: (m: string) => void }) | null
    if (pv?.webkitSetPresentationMode && videoAberto) pv.webkitSetPresentationMode('inline')
    setVideoAberto(false)
  }, [janelaDoc, videoAberto])

  const aberta = !!janelaDoc || videoAberto
  const alternar = useCallback(() => {
    if (aberta) return fechar()
    const abrir = tipo === 'documento' ? abrirDocumento() : abrirVideo()
    abrir.catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'NotAllowedError') return
      toast.error('Não deu para abrir a janela flutuante neste navegador. Tente pelo Chrome ou Edge no computador, ou pelo Safari no iPhone.')
    })
  }, [aberta, fechar, tipo, abrirDocumento, abrirVideo])

  // desenha o relógio no canvas enquanto o vídeo picture-in-picture está aberto
  useEffect(() => {
    if (!videoAberto) return
    const passo = () => desenhar(canvas.current, cRef.current, conteudoRef.current)
    passo()
    const id = window.setInterval(passo, 250)
    return () => window.clearInterval(id)
  }, [videoAberto])

  // botões de tocar/pausar do sistema (vídeo picture-in-picture) mandam no cronômetro
  useEffect(() => {
    if (!videoAberto || !('mediaSession' in navigator)) return
    const ms = navigator.mediaSession
    try {
      ms.setActionHandler('play', () => {
        cRef.current.iniciar()
        void video.current?.play()
      })
      ms.setActionHandler('pause', () => {
        if (cRef.current.alarmeTocando) cRef.current.pararAlarme()
        else cRef.current.pausar()
        void video.current?.play()
      })
    } catch {
      /* navegador sem esses botões */
    }
    return () => {
      try {
        ms.setActionHandler('play', null)
        ms.setActionHandler('pause', null)
      } catch {
        /* nada */
      }
    }
  }, [videoAberto])
  useEffect(() => {
    if (videoAberto && 'mediaSession' in navigator) navigator.mediaSession.playbackState = c.rodando ? 'playing' : 'paused'
  }, [videoAberto, c.rodando])

  // fecha a janela ao sair da conta
  useEffect(() => () => janelaDoc?.close(), [janelaDoc])

  return createElement(
    Contexto.Provider,
    { value: { suportado: tipo !== null, aberta, alternar } },
    children,
    janelaDoc && createPortal(<ConteudoJanela c={c} aoFechar={fechar} />, janelaDoc.document.body),
  )
}

/** A janelinha do Document Picture-in-Picture */
function ConteudoJanela({ c, aoFechar }: { c: Cronometro; aoFechar: () => void }) {
  const { tempo, status, assunto, naPausa, timerAcabou, progresso } = useConteudo(c)
  return (
    <div className="flex h-dvh flex-col bg-cabecalho font-sans text-sobre-cabecalho select-none">
      <div className="flex min-h-0 flex-1 items-center gap-3 px-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xs font-medium text-sobre-cabecalho/75">
            <span className={cn('size-2 shrink-0 rounded-full', c.rodando ? (naPausa ? 'bg-lavanda' : 'bg-lilas') : 'bg-sobre-cabecalho/40')} aria-hidden />
            {status}
          </p>
          <p className="text-[2.6rem] leading-none font-semibold tracking-tight numeros">{tempo}</p>
          {assunto && <p className="mt-1 truncate text-[13px] text-sobre-cabecalho/75">{assunto}</p>}
        </div>
        {c.alarmeTocando ? (
          <button
            type="button"
            onClick={c.pararAlarme}
            aria-label="Parar alarme"
            title="Parar alarme"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-sobre-cabecalho text-cabecalho motion-safe:animate-pulse"
          >
            <BellOff className="size-5" aria-hidden />
          </button>
        ) : (
          !timerAcabou && (
            <button
              type="button"
              onClick={c.rodando ? c.pausar : c.iniciar}
              aria-label={c.rodando ? 'Pausar' : c.decorrido > 0 ? 'Continuar' : 'Iniciar'}
              title={c.rodando ? 'Pausar' : c.decorrido > 0 ? 'Continuar' : 'Iniciar'}
              className="grid size-12 shrink-0 place-items-center rounded-full bg-sobre-cabecalho text-cabecalho transition-transform active:scale-95"
            >
              {c.rodando ? <Pause className="size-5" fill="currentColor" aria-hidden /> : <Play className="ml-0.5 size-5" fill="currentColor" aria-hidden />}
            </button>
          )
        )}
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar a janela flutuante"
          title="Fechar"
          className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-full text-sobre-cabecalho/60 hover:bg-sobre-cabecalho/15 hover:text-sobre-cabecalho"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      {c.modo !== 'cronometro' && (
        <div className="h-1 bg-sobre-cabecalho/15" aria-hidden>
          <div className={cn('h-full', naPausa ? 'bg-lavanda' : 'bg-lilas')} style={{ width: `${progresso * 100}%` }} />
        </div>
      )}
    </div>
  )
}

/** Desenha o relógio no canvas do vídeo picture-in-picture (cores do tema, lidas dos tokens) */
function desenhar(cv: HTMLCanvasElement | null, c: Cronometro, k: ReturnType<typeof useConteudo>) {
  const ctx = cv?.getContext('2d')
  if (!cv || !ctx) return
  const css = getComputedStyle(document.documentElement)
  const cor = (n: string, padrao: string) => css.getPropertyValue(n).trim() || padrao
  const fundo = cor('--c-cabecalho', '#3f3242')
  const texto = cor('--c-sobre-cabecalho', '#f7f1f8')
  const { width: W, height: H } = cv
  ctx.fillStyle = fundo
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = texto
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.globalAlpha = 0.75
  ctx.font = '500 34px Outfit, system-ui, sans-serif'
  ctx.fillText(k.status, W / 2, 62)
  ctx.globalAlpha = 1
  ctx.font = `600 ${k.tempo.length > 5 ? 136 : 156}px Outfit, system-ui, sans-serif`
  ctx.fillText(k.tempo, W / 2, H / 2 + 8)
  if (k.assunto) {
    ctx.globalAlpha = 0.75
    ctx.font = '400 30px Outfit, system-ui, sans-serif'
    let a = k.assunto
    while (a.length > 4 && ctx.measureText(a).width > W - 60) a = a.slice(0, -2)
    ctx.fillText(a === k.assunto ? a : `${a.trimEnd()}…`, W / 2, H - 58)
    ctx.globalAlpha = 1
  }
  if (c.modo !== 'cronometro') {
    ctx.fillStyle = cor(k.naPausa ? '--c-lavanda' : '--c-lilas', '#c0a0c3')
    ctx.fillRect(0, H - 10, W * k.progresso, 10)
  }
}

/** Botão que abre/fecha a janela flutuante (some onde o navegador não tem picture-in-picture) */
export function BotaoJanelaFlutuante({ className, comTexto }: { className?: string; comTexto?: boolean }) {
  const { suportado, aberta, alternar } = useJanelaFlutuante()
  if (!suportado) return null
  const rotulo = aberta ? 'Fechar janela flutuante' : 'Janela flutuante'
  return (
    <button type="button" onClick={alternar} aria-label={rotulo} title={aberta ? rotulo : 'Abrir o cronômetro numa janela flutuante, por cima de outros apps'} aria-pressed={aberta} className={className}>
      <PictureInPicture2 className="size-4" aria-hidden />
      {comTexto && <span>{rotulo}</span>}
    </button>
  )
}
