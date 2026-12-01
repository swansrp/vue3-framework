/**
 * useAgentWorkbench —— 页面级「左历史栏＋单会话工作台」引擎（棒4，framework 通用件）
 *
 * useCoreSession（epc 监理日志业务侧）的 options 泛化版：去掉全部业务键
 * （日期/天气/底稿/修订/合并/回放查找），只保留框架机制——
 * - 能力位/模型信息装配（listAgents 过滤 + getAgentModelInfo，静默失败）；
 * - 素材暂存链：选中即建 PAUSED「素材会话」（单飞创建）→ 逐件暂存上传（attach=false）→
 *   服务端预解析轮询（1.2s）→ 发起时逐件登记 file_attached → resume 补首轮 payload；
 *   旧后端不支持建后未起跑时自动降级「发起时再上传」旧口径（stagingFallback）；
 *   素材会话 10 分钟兜底超时/后端重启 → 重建重传判定（itemUploadSession map）；
 * - 发起闸门与 payload 组装：`{ ...scopePayload, modelName?, instruction }`
 *   （modelName 为棒3 契约框架键，服务端白名单校验，非法回落默认）；
 * - 历史问答（listConversations 按 agentKey 过滤）与旧会话挂载（详情 ext.sessionId 探活）；
 * - 在途找回（sessionActive 取最新 RUNNING；PAUSED 可能是未起跑素材会话，不自动恢复）；
 * - 模型选择（selectModel）：地面态仅记选（随 payload 走）；会话态非 RUNNING 走
 *   sessionResume 携 { modelName }（sticky）；RUNNING 期只记选＋提示「本轮结束后生效」
 *   （RUNNING 期不发 resume，防引擎控制键被误消费）。
 *
 * 🔴 纯框架件：零业务常量、不 import 任何业务模块（组件/composable 均不写死项目名/agent 名）。
 */
import { message as antMessage } from 'ant-design-vue'
import { computed, ref } from 'vue'

import { AGENT_CAPABILITY, type AttachmentItem } from './types'

import {
  getAgentModelInfo,
  getConversation,
  listAgents,
  listConversations,
  sessionActive,
  sessionAttachFile,
  sessionDeleteFile,
  sessionParseFiles,
  sessionParseStatus,
  sessionResume,
  sessionStart,
  sessionStatus,
  sessionStop,
  sessionUpload,
  type AgentFileParseView
} from '@/framework/apis/agent'

/** 历史问答条目（list 视图字段映射；详情 ext.sessionId 才是会话句柄，本列表不携带） */
export interface ConversationItem {
  conversationId: string
  title: string
  /** 毫秒时间戳（后端 llm conversation 底座）；仅排序/展示用 */
  updateTime?: number | null
  messageCount?: number | null
}

export interface UseAgentWorkbenchOptions {
  /** agent 注册键（必传）：能力位装配/发起/在途找回/历史过滤全按它走 */
  agentKey: string
  /**
   * 作用域（每帧读宿主现态）：label＝头部 chip 文案；payload＝随发起/暂存 payload 透传 agent。
   * 传 getter 而非值——宿主页面其他选择器变化后，下一次发起自然带上最新作用域。
   */
  scope?: () => { label?: string; payload?: Record<string, any> | undefined }
  /** 会话终态（任何终态）回调：宿主刷新业务数据 */
  onTerminal?: (kind: 'finish' | 'error' | 'stopped') => void
}

/** 历史列表缺省条数（后端已按新→旧返回，前端再截断一次保口径） */
const DEFAULT_HISTORY_PAGE_SIZE = 50

export function useAgentWorkbench(options: UseAgentWorkbenchOptions) {
  const agentKey = options.agentKey

  /** 每帧读宿主作用域现态（缺省空） */
  const currentScope = () => options.scope?.() ?? {}

  // ==================== 会话与输入态 ====================

  /** 输入（Composer 受控 text：v-model:text 双向；发起/复位时由本处清空） */
  const input = ref('')
  /** 会话句柄（sessionStart/暂存链 resume/openConversation 回填；有值＝会话态挂 AgentPane） */
  const sessionId = ref<string | null>(null)
  const starting = ref(false)
  /** 发起指令快照（起跑时定格）：会话启动期事件未到，由 AgentPane 乐观渲染「我说的话」 */
  const initialInstruction = ref('')

  // ==================== 素材（发起前上传＋预解析，照 useCoreSession 暂存链） ====================

  const files = ref<AttachmentItem[]>([])
  /** 素材会话（PAUSED）：只承接上传/解析；起跑时 resume 并补首轮 payload */
  const stageSessionId = ref<string | null>(null)
  /** 旧后端未支持建后未起跑时置 true：素材退回「发起时再上传」旧口径（不阻塞页面） */
  const stagingFallback = ref(false)
  /** 素材会话创建单飞（并发选文件只建一次；失败后下次重试） */
  let stageSessionPromise: Promise<string | null> | null = null
  /** 上传队列（顺序上传；解析在服务端并行推进，不阻塞后续件上传） */
  const uploadQueue: AttachmentItem[] = []
  let uploadPumping = false
  /** 每件所属素材会话（uid → sessionId）：会话过期重建后据此判定哪些 fileId 需要重传 */
  const itemUploadSession = new Map<string, string>()
  /** 解析状态轮询（单定时器批量查询，避免逐件打爆） */
  let parseTimer: ReturnType<typeof setInterval> | null = null
  let parseFailStreak = 0
  let fileSeq = 0

  /** 素材在途（上传/解析；旧口径下待上传的 staged 也算）＝发起按钮置灰 */
  const processing = computed(() => files.value.some(f =>
    f.status === 'uploading' || f.status === 'parsing'
    || (f.status === 'staged' && !stagingFallback.value)))
  /** 有解析失败项：须重试或删除后才能发起 */
  const hasError = computed(() => files.value.some(f => f.status === 'error'))
  /** 发起闸门：素材全部解析通过（或已移除）才可点 */
  const sendBlocked = computed(() => processing.value || hasError.value)

  /** 剪贴板截图文件名不友好（image.png）时补一个可读名；文件夹选择保留相对路径便于区分同名件 */
  const clipboardFileName = (file: File) => {
    const relative = (file as any).webkitRelativePath
    if (relative && relative.trim()) return relative
    if (file.name && file.name !== 'image.png') return file.name
    const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg')
    return `粘贴图-${String(Date.now()).slice(-6)}.${ext}`
  }

  // ==================== 能力位 / 模型信息 ====================

  const capabilities = ref<string[]>([])
  const health = ref<Record<string, string> | null>(null)
  /** 附件能力位（files.upload 在场才允许暂存素材；缺席时后端上传端点会拒） */
  const canUpload = computed(() => capabilities.value.includes(AGENT_CAPABILITY.FILES_UPLOAD))
  /** 模型信息（棒3 契约）：models 未配（老后端/出厂留空）＝选择器不渲染 */
  const modelInfo = ref<{ model: string; models?: string[] }>({ model: '' })
  /** 用户选定模型（地面态记选随发起走；会话态切换见 selectModel） */
  const selectedModel = ref<string | undefined>(undefined)
  /** 生效模型名（AgentPane 小字/选择器 placeholder 数据源） */
  const effectiveModel = computed(() => selectedModel.value || modelInfo.value.model || '')

  /** 拉取本 agent 能力位：失败静默为空列表＝附件入口完全不渲染且页面不报错 */
  const loadCapabilities = async () => {
    try {
      const resp: any = await listAgents()
      const agents = (resp?.payload as any[]) || []
      const hit = agents.find(a => a?.key === agentKey)
      capabilities.value = Array.isArray(hit?.capabilities) ? hit.capabilities : []
      health.value = hit?.health && typeof hit.health === 'object' ? hit.health : null
    } catch {
      capabilities.value = []
      health.value = null
    }
  }

  /** 模型信息（getAgentModelInfo）：端点未上线/无权限时静默空（选择器不渲染，不弹错） */
  const loadModelInfo = async () => {
    try {
      const info = await getAgentModelInfo()
      modelInfo.value = {
        model: (info?.model || '').trim(),
        models: Array.isArray(info?.models) ? info.models : undefined
      }
    } catch {
      modelInfo.value = { model: '' }
    }
  }

  // ==================== 素材入队 / 上传 / 解析 ====================

  const addFiles = (incoming: File[]) => {
    if (!canUpload.value) {
      antMessage.warning('当前后端未启用附件能力（files.upload 不在能力位），素材无法上传')
      return
    }
    const added: AttachmentItem[] = incoming.map(file => ({
      uid: `stage-${Date.now()}-${fileSeq++}`,
      name: clipboardFileName(file),
      size: file.size,
      progress: 0,
      status: 'staged' as const,
      file
    }))
    if (added.length === 0) return
    files.value = [...files.value, ...added]
    // 入队的是响应式代理（直接改原始对象不会触发 chips 刷新）
    for (const item of files.value) {
      if (added.some(a => a.uid === item.uid)) uploadQueue.push(item)
    }
    void pumpUploads()
  }

  /** 素材会话惰性创建（PAUSED，只建一次）：旧后端忽略 startPaused 时停掉并降级旧口径 */
  const createStageSession = async (): Promise<string | null> => {
    const resp: any = await sessionStart(agentKey, currentScope()?.payload || undefined, 'KEEP_RUNNING', true)
    const state = resp?.payload
    const id = state?.sessionId
    if (!id) throw new Error('素材会话创建失败')
    if (state?.status !== 'PAUSED') {
      // 后端未支持建后未起跑：已按空 payload 起跑，停掉并退回「发起时再上传」
      stagingFallback.value = true
      try {
        await sessionStop(id)
      } catch {
        // 停止失败留给心跳守卫兜底
      }
      return null
    }
    stageSessionId.value = id
    stagingFallback.value = false
    return id
  }

  const ensureStageSession = async (): Promise<string | null> => {
    if (stageSessionId.value) return stageSessionId.value
    if (!stageSessionPromise) {
      stageSessionPromise = createStageSession().finally(() => {
        stageSessionPromise = null
      })
    }
    return stageSessionPromise
  }

  /** 素材会话是否仍可续用（建后未起跑有 10 分钟兜底超时） */
  const isStageSessionAlive = async (id: string): Promise<boolean> => {
    try {
      const resp: any = await sessionStatus(id)
      return resp?.payload?.status === 'PAUSED'
    } catch {
      return false
    }
  }

  /** 丢弃素材会话（过期/复位/清空素材时）：停掉防悬空；resume 成功的会话不走这里 */
  const discardStageSession = () => {
    const sid = stageSessionId.value
    stageSessionId.value = null
    stopParsePolling()
    if (sid) {
      void sessionStop(sid).catch(() => {
        // 已终态/不存在均幂等
      })
    }
  }

  /** 上传队列泵（顺序上传；解析由服务端并行推进，不阻塞后续件） */
  const pumpUploads = async () => {
    if (uploadPumping) return
    uploadPumping = true
    try {
      while (uploadQueue.length > 0) {
        const item = uploadQueue.shift()
        if (!item || !files.value.some(f => f.uid === item.uid)) continue
        await uploadOneStaged(item)
      }
    } finally {
      uploadPumping = false
    }
  }

  /** 单件：暂存上传 → 受理预解析（settle 由轮询收口）。
   *  素材会话过期（建后未起跑 10 分钟兜底/后端重启）自动重建并重试一次。 */
  const uploadOneStaged = async (item: AttachmentItem) => {
    if (!item.file) return
    item.error = undefined
    item.parseChars = undefined
    item.parseNote = undefined
    item.status = 'uploading'
    item.progress = 0
    for (let attempt = 0; attempt < 2; attempt++) {
      let sid: string | null = null
      try {
        sid = await ensureStageSession()
      } catch (e: any) {
        item.status = 'error'
        item.error = e?.message || '素材会话创建失败'
        return
      }
      if (!sid) {
        // 旧后端（不支持建后未起跑）：退回发起时上传，不阻断页面
        item.status = 'staged'
        return
      }
      try {
        const resp: any = await sessionUpload(sid, item.file, (ev: any) => {
          item.progress = ev.total ? Math.min(99, Math.round((ev.loaded / ev.total) * 100)) : 0
        }, false)
        const fileRef = resp?.payload
        item.fileId = fileRef?.fileId
        if (fileRef?.name) item.name = fileRef.name
        item.progress = 100
        if (!item.fileId) throw new Error('上传响应缺少 fileId')
        itemUploadSession.set(item.uid, sid)
        item.status = 'parsing'
        await sessionParseFiles(sid, [item.fileId])
        ensureParsePolling()
        return
      } catch (e: any) {
        item.error = e?.message || '上传失败'
        // 首次失败若是会话已过期：重建素材会话再试一次（文件还在内存里，重传成本低）
        if (attempt === 0 && isSessionGoneError(item.error)) {
          discardStageSession()
          item.progress = 0
          continue
        }
        item.status = 'error'
        if (isSessionGoneError(item.error)) discardStageSession()
        return
      }
    }
  }

  /** 会话已结束/不存在一类错误（需要重建素材会话后重试） */
  const isSessionGoneError = (message?: string) =>
    !!message && /会话已结束|不存在|已停止|无法上传|无法解析/.test(message)

  /** 解析状态轮询：批量查询当前 parsing 的件，终态回写 chip */
  const ensureParsePolling = () => {
    if (parseTimer) return
    parseTimer = setInterval(() => void pollParseStatus(), 1200)
  }

  const stopParsePolling = () => {
    if (parseTimer) {
      clearInterval(parseTimer)
      parseTimer = null
    }
    parseFailStreak = 0
  }

  const pollParseStatus = async () => {
    const sid = stageSessionId.value
    const pending = files.value.filter(f => f.status === 'parsing' && f.fileId)
    if (!sid || pending.length === 0) {
      stopParsePolling()
      return
    }
    try {
      const resp: any = await sessionParseStatus(sid, pending.map(f => f.fileId as string))
      parseFailStreak = 0
      const list = (resp?.payload as AgentFileParseView[] | undefined) || []
      for (const view of list) {
        const item = files.value.find(f => f.fileId === view.fileId)
        if (!item) continue
        if (view.status === 'DONE' || view.status === 'SKIPPED') {
          item.status = 'parsed'
          item.parseChars = view.chars || undefined
          item.parseNote = view.status === 'SKIPPED' ? '解析能力未启用，已跳过校验' : undefined
          item.error = undefined
        } else if (view.status === 'FAILED') {
          item.status = 'error'
          item.error = view.error || '解析失败'
        }
      }
    } catch (e: any) {
      // 连续失败（会话过期/后端重启）→ 全部标失败，用户重试时重建会话
      parseFailStreak += 1
      if (parseFailStreak >= 5) {
        for (const item of pending) {
          item.status = 'error'
          item.error = e?.message || '解析状态查询失败'
        }
        stopParsePolling()
        if (isSessionGoneError(pending[0]?.error)) discardStageSession()
      }
    }
    if (!files.value.some(f => f.status === 'parsing')) stopParsePolling()
  }

  /** 移除素材：本地出队＋删暂存件（未登记的才可删，后端幂等）；清空后丢弃素材会话 */
  const removeFile = (uid: string) => {
    if (starting.value) return
    const item = files.value.find(f => f.uid === uid)
    if (!item || item.status === 'uploading') return
    files.value = files.value.filter(f => f.uid !== uid)
    itemUploadSession.delete(uid)
    const sid = stageSessionId.value
    if (sid && item.fileId) {
      void sessionDeleteFile(sid, item.fileId).catch(() => {
        // 已登记/已清理：后端按人话拒绝或幂等，前端移除照常
      })
    }
    if (files.value.length === 0) discardStageSession()
    else if (!files.value.some(f => f.status === 'parsing')) stopParsePolling()
  }

  /** 失败重试：删旧暂存件→重新入队（上传＋解析整链重来；会话过期则重建） */
  const retryFile = (uid: string) => {
    const item = files.value.find(f => f.uid === uid)
    if (!item || !item.file || item.status === 'uploading' || item.status === 'parsing') return
    const oldFileId = item.fileId
    const sid = stageSessionId.value
    if (sid && oldFileId) {
      void sessionDeleteFile(sid, oldFileId).catch(() => {
        // 幂等
      })
    }
    item.fileId = undefined
    item.error = undefined
    item.parseChars = undefined
    item.parseNote = undefined
    item.status = 'staged'
    uploadQueue.push(item)
    void pumpUploads()
  }

  /** 发起成功收口：挂过程工作台、清素材与输入（素材已随会话进入模型上下文），并刷新历史 */
  const finishStart = (id: string) => {
    sessionId.value = id
    // 素材会话即本会话：不 stop，清句柄即可
    stageSessionId.value = null
    files.value = []
    uploadQueue.length = 0
    itemUploadSession.clear()
    stopParsePolling()
    input.value = ''
    void loadHistory()
  }

  // ==================== 发起 / 复位 / 找回 ====================

  /** 发起（地面态入口，Composer @send）：闸门 → 有素材走暂存链，无素材直接 sessionStart */
  const start = async (instructionArg?: string) => {
    if (starting.value) return
    if (sessionId.value) return
    if (processing.value) {
      antMessage.warning('素材还在上传/解析中，请等全部解析完成后再发起')
      return
    }
    if (hasError.value) {
      antMessage.warning('有素材未解析通过：请点「重试」或删除后再发起')
      return
    }
    const typed = (instructionArg ?? input.value ?? '').trim()
    // 有素材即可发起（指令可空，缺的信息 AI 会追问）；纯文字发起才要求先写内容
    if (!typed && files.value.length === 0) {
      antMessage.warning('先输入内容或添加附件后再发起')
      return
    }
    await doStart(typed)
  }

  /**
   * 真正起跑：
   * - 有素材（正常态）：素材已上传＋解析到素材会话（PAUSED）——确认会话仍活（10 分钟兜底可能
   *   已回收，回收则重建并重传）→ 逐件登记 file_attached → resume 并带首轮 payload 补丁；
   * - 无素材：直接带完整 payload 起跑；
   * - 旧后端（不支持建后未起跑）：退回「建会话→逐件上传（attach=true）→resume」旧口径。
   * payload 组装＝`{ ...scopePayload, modelName?, instruction }`（modelName 棒3 框架键）。
   */
  const doStart = async (typedInstruction: string) => {
    starting.value = true
    try {
      const instruction = typedInstruction || undefined
      initialInstruction.value = instruction || ''
      const payload: Record<string, any> = {
        ...(currentScope()?.payload || {}),
        ...(selectedModel.value ? { modelName: selectedModel.value } : {}),
        instruction
      }
      const hasFiles = files.value.length > 0

      if (hasFiles && !stagingFallback.value) {
        let sid = stageSessionId.value
        if (!sid || !(await isStageSessionAlive(sid))) {
          discardStageSession()
          sid = await createStageSession()
          if (!sid) {
            // 后端不支持建后未起跑：走旧口径
            await startLegacy(payload)
            void loadHistory()
            return
          }
        }
        // 确保每件都在当前素材会话里：会话过期重建后旧 fileId 失效，按 uploadSessionId 判定重传
        // （内容不变，不重复解析）
        for (const item of files.value) {
          if (!item.file) continue
          if (item.fileId && itemUploadSession.get(item.uid) === sid) continue
          try {
            const uploadResp: any = await sessionUpload(sid, item.file, undefined, false)
            const fileId = uploadResp?.payload?.fileId
            if (!fileId) throw new Error('上传响应缺少 fileId')
            item.fileId = fileId
            itemUploadSession.set(item.uid, sid)
          } catch (e: any) {
            item.status = 'error'
            item.error = e?.message || '素材重新上传失败'
          }
        }
        if (hasError.value) {
          antMessage.warning('部分素材重新上传失败：请点「重试」或删除后再发起')
          return
        }
        // 登记：模型上下文只含解析通过的素材
        for (const item of files.value) {
          if (!item.fileId) continue
          try {
            await sessionAttachFile(sid, item.fileId)
          } catch (e: any) {
            item.status = 'error'
            item.error = e?.message || '素材登记失败'
          }
        }
        if (hasError.value) {
          antMessage.warning('部分素材登记失败：请点「重试」或删除后再发起')
          return
        }
        // 首轮 payload 补丁：素材会话创建时指令/模型未落定，resume 时合并
        await sessionResume(sid, undefined, payload)
        finishStart(sid)
        return
      }

      await startLegacy(payload)
      void loadHistory()
    } catch (e: any) {
      antMessage.error(e?.message || 'AI 会话启动失败')
    } finally {
      starting.value = false
    }
  }

  /** 旧口径起跑（无素材/后端不支持建后未起跑）：sessionStart 带完整 payload；
   *  PAUSED 时逐件上传（attach=true）再 resume，RUNNING 时附件走运行期增量注入 */
  const startLegacy = async (payload: Record<string, any>) => {
    const hasFiles = files.value.length > 0
    // 无素材却有残留素材会话（理论上已被移除路径丢弃）：起跑前清掉，防悬空
    if (!hasFiles && stageSessionId.value) discardStageSession()
    // KEEP_RUNNING 按次覆盖定义缺省（STOP_ON_DETACH）：工作台切换/关页/刷新不能把在途会话静默停掉
    const resp: any = await sessionStart(agentKey, payload, 'KEEP_RUNNING', hasFiles)
    const state = resp?.payload
    const id = state?.sessionId
    if (!id) {
      antMessage.error('AI 会话启动失败')
      return
    }
    if (!hasFiles) {
      finishStart(id)
      return
    }
    const deferred = state?.status === 'PAUSED'
    for (const item of files.value) {
      if (!item.file) continue
      try {
        const uploadResp: any = await sessionUpload(id, item.file, (ev: any) => {
          item.progress = ev.total ? Math.min(99, Math.round((ev.loaded / ev.total) * 100)) : 0
        })
        item.fileId = uploadResp?.payload?.fileId
      } catch (e: any) {
        item.status = 'error'
        item.error = e?.message || '上传失败'
      }
    }
    if (hasError.value) {
      antMessage.warning('有素材上传失败：请点「重试」或删除后再发起')
      return
    }
    if (deferred) {
      await sessionResume(id)
    }
    finishStart(id)
  }

  /** 会话终态（AgentPane @finished 转入）：刷新历史＋通知宿主 */
  const onFinished = (kind: 'finish' | 'error' | 'stopped') => {
    void loadHistory()
    options.onTerminal?.(kind)
  }

  /** 「重新发起」（AgentPane @restart 转入）：清句柄回地面态（输入保留，素材已随会话消费） */
  const restart = () => {
    sessionId.value = null
    initialInstruction.value = ''
  }

  /** 新对话（左栏按钮）：清句柄/输入/素材/暂存会话丢弃，回全新地面态 */
  const resetPanel = () => {
    sessionId.value = null
    input.value = ''
    initialInstruction.value = ''
    files.value = []
    uploadQueue.length = 0
    itemUploadSession.clear()
    discardStageSession()
  }

  /** 进页找回在途会话：KEEP_RUNNING 让会话在后台跑，但句柄是内存态会丢——
   *  用 sessionActive 拉本人非终态会话，取最新一条 RUNNING 重挂过程工作台。只认 RUNNING：
   *  PAUSED 可能是尚未起跑的素材暂存会话，重挂会显示空暂停台，故不自动恢复。 */
  const restoreActive = async () => {
    if (sessionId.value || starting.value) return
    try {
      const resp: any = await sessionActive(agentKey)
      const list = (resp?.payload as any[] | undefined) || []
      // 后端按新→旧返回；取第一条 RUNNING（ask_user 等待回答时会话仍是 RUNNING）
      const hit = list.find(s => s?.sessionId && s.status === 'RUNNING')
      if (hit?.sessionId) {
        sessionId.value = hit.sessionId
      }
    } catch {
      // 找回是增强项：失败不阻断工作台
    }
  }

  // ==================== 历史问答 / 旧会话挂载 / 模型选择 ====================

  const history = ref<ConversationItem[]>([])
  const historyLoading = ref(false)

  /** 历史问答（listConversations 按 agentKey 过滤，autonomous 的 agentCode==agentKey）；
   *  list 视图不带 ext——会话句柄要开详情从 assistant 消息 ext.sessionId 取 */
  const loadHistory = async (limit: number = DEFAULT_HISTORY_PAGE_SIZE) => {
    historyLoading.value = true
    try {
      const resp: any = await listConversations(agentKey)
      const list = (resp?.payload as any[] | undefined) || []
      const mapped: ConversationItem[] = list
        .filter(c => c?.conversationId)
        .map(c => ({
          conversationId: String(c.conversationId),
          title: c.title || '（无标题）',
          updateTime: c.updateTime ?? c.createTime ?? null,
          messageCount: typeof c.messageCount === 'number' ? c.messageCount : null
        }))
      mapped.sort((a, b) => (b.updateTime || 0) - (a.updateTime || 0))
      history.value = limit > 0 ? mapped.slice(0, limit) : mapped
    } catch {
      // 历史是增强项：失败不阻断工作台（列表保持上一态→清空）
      history.value = []
    } finally {
      historyLoading.value = false
    }
  }

  /** 打开历史问答：详情取 assistant 消息 ext.sessionId → sessionStatus 探活——
   *  活：挂 AgentPane（非只读，可续跑）；过期：仅提示（历史记录仍在库里） */
  const openConversation = async (conversationId: string) => {
    if (starting.value) return
    try {
      const resp: any = await getConversation(conversationId)
      const detail = resp?.payload
      if (!detail) {
        antMessage.warning('对话不存在或已过期')
        void loadHistory()
        return
      }
      const messages = Array.isArray(detail?.messages) ? detail.messages : []
      const sid = [...messages]
        .reverse()
        .find(m => m?.role === 'assistant' && m?.ext?.sessionId)?.ext?.sessionId || null
      if (!sid) {
        antMessage.info('该对话没有关联的框架会话，仅存历史记录')
        return
      }
      const probe: any = await sessionStatus(sid)
      if (!probe?.payload?.status) {
        antMessage.info('该会话已过期（保留期已过），仅存历史记录')
        return
      }
      sessionId.value = sid
      initialInstruction.value = ''
    } catch (e: any) {
      const msg = String(e?.message || e || '')
      if (/不存在|过期/.test(msg)) {
        antMessage.info('该会话已过期（保留期已过），仅存历史记录')
      } else {
        antMessage.error(e?.message || '历史会话加载失败')
      }
    }
  }

  /**
   * 选定模型（选择器 @change）：
   * - 地面态（无 sessionId）→ 仅记选，发起时随 payload 走；
   * - 会话态且非 RUNNING（PAUSED/FINISHED/FAILED/STOPPED）→ sessionResume 携
   *   { modelName }（棒3：resume 普通恢复对该键放行＝sticky，重启下一轮生效）；
   * - 会话态 RUNNING → 仅记选＋提示（RUNNING 期不发 resume，防引擎控制键被误消费）。
   */
  const selectModel = async (name: string) => {
    const target = (name || '').trim()
    if (!target) return
    const sid = sessionId.value
    if (!sid) {
      selectedModel.value = target
      return
    }
    try {
      const resp: any = await sessionStatus(sid)
      const status = resp?.payload?.status || ''
      if (status === 'RUNNING') {
        selectedModel.value = target
        antMessage.info('本轮结束后生效')
        return
      }
      await sessionResume(sid, undefined, { modelName: target })
      selectedModel.value = target
    } catch (e: any) {
      antMessage.error(e?.message || '模型切换失败')
    }
  }

  /** 离页清理：停解析轮询；素材会话未起跑就停掉（不留 10 分钟悬空会话）。
   *  发起中（starting）不停——resume 可能已完成，误停会把刚开始跑的会话杀掉 */
  const dispose = () => {
    stopParsePolling()
    const sid = stageSessionId.value
    stageSessionId.value = null
    if (sid && !starting.value) {
      void (async () => {
        // 只停仍 PAUSED 的会话（resume 成功即 RUNNING，交给 KEEP_RUNNING 后台跑完）
        if (await isStageSessionAlive(sid)) {
          await sessionStop(sid).catch(() => {
            // 已终态/不存在均幂等
          })
        }
      })()
    }
  }

  return {
    // 状态
    input,
    sessionId,
    starting,
    initialInstruction,
    files,
    stageSessionId,
    stagingFallback,
    processing,
    hasError,
    sendBlocked,
    capabilities,
    health,
    canUpload,
    modelInfo,
    selectedModel,
    effectiveModel,
    history,
    historyLoading,
    // 动作
    loadCapabilities,
    loadModelInfo,
    addFiles,
    removeFile,
    retryFile,
    start,
    onFinished,
    restart,
    resetPanel,
    restoreActive,
    loadHistory,
    openConversation,
    selectModel,
    dispose
  }
}
