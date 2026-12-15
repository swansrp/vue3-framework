/**
 * agent 通用控制与调试接口（llm 基础框架 /web/api/agent 的前端封装）
 *
 * 两类 agent 统一入口：自主会话（start/pause/resume/stop/status/events/rate）+
 * flow 编排管理（registry/detail/save/reset/traces，自 chatbi 上提泛化）。
 * request() 返回 {status, payload, response} 包装，业务数据在 resp.payload。
 */
import type { AxiosProgressEvent } from 'axios'

import { buildGetApiByType, buildPostApiByType } from '@/framework/apis'
import { get, post, uploadParts } from '@/framework/network/request'

const agentApiType = '/api/agent'

// ==================== 自主会话 ====================

// 两类 agent 注册表清单（key/displayName/type: flow|autonomous/skillCode）
export const listAgents = () =>
  get(buildGetApiByType('/agents', agentApiType), {}, {}, false, false, false)

/**
 * 当前生效模型名（框架级通用：输入条展示「这次跑的是哪个模型」）。
 * 后端按 AGENT 用途取 sys_config/yaml 覆盖后的实际值；老后端无该端点时静默空串（showErr=false）。
 */
export const getAgentModelName = async (): Promise<string> => {
  const resp: any = await get(buildGetApiByType('/model', agentApiType), {}, {}, false, false, false)
  const p = resp?.payload
  return typeof p === 'string' ? p : (p?.model ?? '')
}

/**
 * 当前生效模型＋候选清单（棒3 契约）：payload={model, models?}。
 * models 未配（老后端/出厂留空）不带该键＝模型选择器不渲染（只读小字模式）。
 * 老后端 payload 直接是字符串（getAgentModelName 旧口径），此处兼容取 model=''。
 */
export const getAgentModelInfo = async (): Promise<{ model: string; models?: string[] }> => {
  const resp: any = await get(buildGetApiByType('/model', agentApiType), {}, {}, false, false, false)
  const p = resp?.payload ?? {}
  const models = Array.isArray(p?.models)
    ? p.models.filter((m: any) => typeof m === 'string' && m.trim())
    : undefined
  return {
    model: typeof p === 'string' ? p : (p?.model ?? ''),
    models: models && models.length ? models : undefined
  }
}

// 统一注册中心清单（三类归一：flow/autonomous/dynamic，agentCode/displayName/kind/skillCode；
// 历史/评价按 agentCode 归组的展示名数据源）
export const getAgentRegistry = () =>
  get(buildGetApiByType('/registry', agentApiType), {}, {}, false, false, false)

// 能力包清单（core/agent-console，M14 棒 1＝只读无写口）：代码登记上来的系统级能力包、
// 包内工具注册名与副作用档；payload={packages:[{name,displayName,module,tags,tools,description}],toolNames:[...]}
export const getCapabilityPackages = () =>
  get(buildGetApiByType('/capability/packages', agentApiType), {}, {}, false, false, false)

// 会话装配单（core/agent-console，M14 棒 2＝只读）：按会话查"当时手里有什么"——工具面定形清单、
// 模型档、注入技能与版本、提示词段与业务标注；棒 2 之前发起的历史会话没有快照，payload 为空。
// include（棒 2 增量）＝'prompt'／'conversation'：这两件重载荷默认不下发，显式展开才回，
// 且服务端按身份闸拦（只有发起人本人与平台管理员能拿到原文），被拒不按空数据处理
export const getAgentManifest = (sessionId: string, include?: string) =>
  get(buildGetApiByType(`/manifest/${sessionId}`, agentApiType), { include }, {}, false, false, false)

// 最近的装配单（agentKey 空＝跨 agent，按定形时刻新→旧；limit 后端截 100）
export const listRecentManifest = (agentKey?: string, limit?: number) =>
  get(buildGetApiByType('/manifest/recent', agentApiType), { agentKey, limit }, {}, false, false, false)

// 发起自主 agent 会话：返回状态快照（sessionId 供控制与轮询）；
// detachPolicy 可选覆盖（'STOP_ON_DETACH' 断开即停 / 'KEEP_RUNNING' 后台继续可重连），
// 策略由发起页面按场景定义，不传回落定义层默认。
// startPaused=true＝只建会话不起 run 线程（快照直接 PAUSED）：调用方先在暂停窗口内上传
// 素材附件，再 sessionResume 起跑——首轮提示词由 resume 时组装，附件天然入首轮（无竞态）
export const sessionStart = (
  agentKey: string,
  payload?: Record<string, any>,
  detachPolicy?: string,
  startPaused?: boolean
) =>
  post(
    buildPostApiByType('/session/start', agentApiType),
    {},
    { agentKey, payload, detachPolicy, startPaused },
    false
  )

// 暂停会话（note 暂停说明，事件流展示）；run 线程在下一检查点阻塞
export const sessionPause = (sessionId: string, note?: string) =>
  post(buildPostApiByType(`/session/${sessionId}/pause`, agentApiType), {}, { note }, false)

// 恢复会话（guidance 补充指导语注入下一轮上下文）。
// payload（可选）：仅对「建后未起跑」（startPaused）会话生效——素材会话先建后补指令时，
// 起跑前把最终业务参数合并进 start payload；普通暂停恢复后端忽略该字段。
/** 运行期插话（排队/插话功能）：文本写入控制键，引擎下一轮循环头作为用户消息注入；
 *  GUIDANCE 事件即时发布，对话流立刻可见。仅 RUNNING 可插。 */
export const sessionInterject = (sessionId: string, text: string) =>
  post(buildPostApiByType(`/session/${sessionId}/interject`, agentApiType), {}, { text }, false)

export const sessionResume = (sessionId: string, guidance?: string, payload?: Record<string, any>) =>
  post(buildPostApiByType(`/session/${sessionId}/resume`, agentApiType), {}, { guidance, payload }, false)

// 作答 LLM 提问（ask_user 阻塞等待中）：answer 与 skipped 至少其一；
// 作答写入控制键由工具线程消费，问题状态随 status 轮询刷新
export const sessionAnswer = (sessionId: string, questionId: number, answer?: string, skipped?: boolean) =>
  post(buildPostApiByType(`/session/${sessionId}/answer`, agentApiType), {}, { questionId, answer, skipped }, false)

// 收口待确认口径（终态后可操作，重复收口幂等覆盖）：revised=false 一键确认（认可自决口径）；
// revised=true 改口径（note 新口径说明必填）——会话侧仅标状态，业务写回（重生成等）由前端另调业务端点
export const sessionResolveConfirmation = (sessionId: string, confirmationId: number, revised?: boolean, note?: string) =>
  post(
    buildPostApiByType(`/session/${sessionId}/confirmation/${confirmationId}/resolve`, agentApiType),
    {},
    { revised: !!revised, note },
    false
  )

// 停止会话（幂等）：停止键跨实例生效 + 属主线程中断加速收口
export const sessionStop = (sessionId: string) =>
  post(buildPostApiByType(`/session/${sessionId}/stop`, agentApiType), {}, {}, false)

// 会话状态快照（含阶段清单 stages 与失联判定）
export const sessionStatus = (sessionId: string) =>
  get(buildGetApiByType(`/session/${sessionId}/status`, agentApiType), {}, {}, false, false, false)

// 事件流增量读取（seq 大于 sinceSeq，前端 2s 轮询数据源）
export const sessionEvents = (sessionId: string, sinceSeq: number) =>
  get(buildGetApiByType(`/session/${sessionId}/events`, agentApiType), { sinceSeq }, {}, false, false, false)

// 活跃会话列表（本人发起的非终态会话，新→旧；刷新/重连场景数据源，
// 快照带 subject 供业务维度定向重连，如资产生成按业务 agentCode 筛）
export const sessionActive = (agentKey?: string) =>
  get(buildGetApiByType('/sessions/active', agentApiType), { agentKey }, {}, false, false, false)

// 会话评价（like/dislike，空=取消；feedback 收集反馈文本；runIndex 携＝按轮评价，缺省＝会话级）
export const sessionRate = (sessionId: string, rating: string, feedback?: string, runIndex?: number) =>
  post(buildPostApiByType(`/session/${sessionId}/rate`, agentApiType), {}, { rating, feedback, runIndex }, false)

// ==================== 会话附件（P0a 附件协议） ====================

// 上传会话附件：multipart 字段名 file。具名 part 与 boundary 只能由浏览器生成，
// 走 uploadParts（不写死 Content-Type、不吃 {data:{}} 包裹），baseURL/鉴权头与既有请求同源。
// 进度回调原样透给调用方（附件 chips 进度条）；非 SUCCESS 信封在此抛人话（uploadParts 不判信封）。
export const sessionUpload = (
  sessionId: string,
  file: File,
  onUploadProgress?: (progressEvent: AxiosProgressEvent) => void,
  /** false＝暂存上传：只落存储不登记 file_attached（发起前素材先上传＋预解析，解析通过后再登记） */
  attach = true
) => {
  const formData = new FormData()
  formData.append('file', file)
  return uploadParts(
    buildPostApiByType(`/session/${sessionId}/files`, agentApiType),
    formData,
    attach ? {} : { attach: false },
    onUploadProgress
  ).then((resp: any) => {
    if (resp?.status && resp.status.code !== 0) {
      throw new Error(resp?.payload?.errMsg || resp?.status?.details || `上传失败（${resp.status.code}）`)
    }
    return resp
  })
}

// 登记暂存附件（attach=false 上传的素材，起跑前逐件登记；已登记幂等）
export const sessionAttachFile = (sessionId: string, fileId: string) =>
  post(buildPostApiByType(`/session/${sessionId}/files/${fileId}/attach`, agentApiType), {}, {}, false)

// 删除暂存附件（仅限未登记的；前端移除素材 chip 时调用，幂等）
export const sessionDeleteFile = (sessionId: string, fileId: string) =>
  post(buildPostApiByType(`/session/${sessionId}/files/${fileId}/delete`, agentApiType), {}, {}, false)

/** 预解析状态（后端异步任务；chips 展示解析中/通过/失败） */
export interface AgentFileParseView {
  fileId: string
  name?: string | null
  /** PENDING / PARSING / DONE / FAILED / SKIPPED */
  status: string
  ok: boolean
  chars?: number | null
  seconds?: number | null
  preview?: string | null
  error?: string | null
}

// 受理预解析（批量，幂等）：上传成功后立即调用
export const sessionParseFiles = (sessionId: string, fileIds: string[]) =>
  post(buildPostApiByType(`/session/${sessionId}/files/parse`, agentApiType), {}, { fileIds }, false)

// 预解析状态轮询（批量）
export const sessionParseStatus = (sessionId: string, fileIds: string[]) =>
  get(buildGetApiByType(`/session/${sessionId}/files/parse`, agentApiType), { fileIds }, {}, false, false, false)

// 本会话附件清单（文件卡回显/刷新恢复的数据源；后端以 file_attached 事件为正源重建）
export const sessionFiles = (sessionId: string) =>
  get(buildGetApiByType(`/session/${sessionId}/files`, agentApiType), {}, {}, false, false, false)

// 会话产物读址续签（点击产物卡先取新鲜预签名地址；事件自带地址仅生成时刻约 1h 有效，历史回放必过期）
export const sessionArtifactUrl = (sessionId: string, fileId: string) =>
  get(buildGetApiByType(`/session/${sessionId}/artifact/${fileId}/url`, agentApiType), {}, {}, false, false, false)

// ==================== 通用评价（flow/autonomous 两型统一，skill 底座） ====================

// 回答评价（like/dislike，空=取消）：ratingId 业务自定（如 conversationId:messageId / sessionId）；
// 有业务钩子的 skill（如 chatbi 对话正文双写）由后端按 skillCode 分发接管记录组装
export const saveRating = (req: {
  skillCode: string
  ratingId: string
  rating?: string
  conversationId?: string
  messageId?: string
  question?: string
  answer?: string
  messageTime?: number
  ext?: Record<string, string>
}) => post(buildPostApiByType('/rating/save', agentApiType), {}, req, false)

// 评价运营统计（跨访问人聚合；类型/评价人/时间段/关键词通用维度 + extEquals 业务维度精确匹配，
// extEquals 以 JSON 对象串透传，如 {"tableId":"xxx"}）
export const getRatingStat = (params: {
  skillCode: string
  rating?: string
  operator?: string
  startTime?: number
  endTime?: number
  keyword?: string
  extEquals?: Record<string, string>
}) =>
  get(
    buildGetApiByType('/rating/stat', agentApiType),
    {
      ...params,
      extEquals:
        params.extEquals && Object.keys(params.extEquals).length > 0 ? JSON.stringify(params.extEquals) : undefined
    },
    {},
    false,
    false,
    false
  )

// 单条评价读取（两个评价写口的对称读口，回显"已点赞/已点踩"点亮态）：ratingId 口径同写口
// （会话评价=sessionId，通用评价=conversationId:messageId）；未评价或已过保留期 payload 为空
export const getRatingDetail = (skillCode: string, ratingId: string) =>
  get(buildGetApiByType('/rating/detail', agentApiType), { skillCode, ratingId }, {}, false, false, false)

// ==================== flow 编排管理（自 chatbi 上提） ====================
// skill 注册表（skill 下链清单 + 画布可用结点类型 schema；工作台启动数据源）
export const getFlowRegistry = (skillCode: string) =>
  get(buildGetApiByType('/flow/registry', agentApiType), { skillCode }, {}, false, false, false)

// 流程编排详情（库中无自定义时后端返回内置默认链，builtin=true）
export const getFlowDetail = (flowKey: string) =>
  get(buildGetApiByType('/flow/detail', agentApiType), { flowKey }, {}, false, false, false)

// 保存流程编排（后端结构校验后落库，提示词即改即生效）
export const saveFlow = (flowKey: string, graph: Record<string, any>) =>
  post(buildPostApiByType('/flow/save', agentApiType), {}, { flowKey, graph }, false)

// 重置流程编排为内置默认链（删库中自定义记录，幂等）；后端无 @RequestBody，flowKey 走 query 绑定
export const resetFlow = (flowKey: string) =>
  post(buildPostApiByType('/flow/reset', agentApiType), { flowKey }, {}, false)

// 执行轨迹列表（Redis 按访问人保留；skillCode/flowKey 过滤，limit 截断新→旧）
export const getFlowTraces = (params: { skillCode?: string; flowKey?: string; limit?: number }) =>
  get(buildGetApiByType('/flow/traces', agentApiType), params, {}, false, false, false)

// 执行轨迹详情（含 llm 提示词/回答、extract 输入/结果全文）
export const getFlowTraceDetail = (traceId: string) =>
  get(buildGetApiByType(`/flow/trace/${traceId}`, agentApiType), {}, {}, false, false, false)

// ==================== 通用历史对话（跨 agent 聚合，llm conversation 底座） ====================

// 历史对话列表（当前访问人；agentCode 空=跨 agent 聚合，实现「历史在一起显示」）
// scope=all 跨发起人聚合（管理类页面看全量，列表项带 operator）；缺省只看本人
export const listConversations = (agentCode?: string, scope?: string) =>
  get(buildGetApiByType('/conversations', agentApiType), { agentCode, scope }, {}, false, false, false)

// 历史对话详情（正文消息列表，ext.payload 供业务壳重放应答）
export const getConversation = (conversationId: string) =>
  get(buildGetApiByType(`/conversations/${conversationId}`, agentApiType), {}, {}, false, false, false)

// 删除历史对话（幂等）
export const deleteConversation = (conversationId: string) =>
  post(buildPostApiByType(`/conversations/${conversationId}/delete`, agentApiType), {}, {}, false)

// 重命名历史对话（仅本人）
export const renameConversation = (conversationId: string, title: string) =>
  post(buildPostApiByType(`/conversations/${conversationId}/title`, agentApiType), {}, { title }, false)

// 置顶 / 取消置顶（仅本人；置顶对话不参与后台保留期过期）
export const pinConversation = (conversationId: string, pinned: boolean) =>
  post(buildPostApiByType(`/conversations/${conversationId}/pin`, agentApiType), {}, { pinned }, false)

// 对话项目（文件夹）：列表 / 新建 / 重命名 / 删除（删除项目仅移出对话，不删对话）
export const listConversationFolders = () =>
  get(buildGetApiByType('/conversation-folders', agentApiType), {}, {}, false, false, false)

export const createConversationFolder = (name: string) =>
  post(buildPostApiByType('/conversation-folders', agentApiType), {}, { name }, false)

export const renameConversationFolder = (folderId: string, name: string) =>
  post(buildPostApiByType(`/conversation-folders/${folderId}/rename`, agentApiType), {}, { name }, false)

export const deleteConversationFolder = (folderId: string) =>
  post(buildPostApiByType(`/conversation-folders/${folderId}/delete`, agentApiType), {}, {}, false)

// 移动对话到项目（folderId 传 null/空串＝移出项目到未分组）
export const assignConversationFolder = (conversationId: string, folderId: string | null) =>
  post(buildPostApiByType(`/conversations/${conversationId}/folder`, agentApiType), {}, { folderId }, false)

// 消息评价（like/dislike，空=取消；正文内嵌 rating + SkillRating 快照双写，返回改写后对话）
export const rateConversationMessage = (conversationId: string, messageId: string, rating: string) =>
  post(buildPostApiByType(`/conversations/${conversationId}/rate`, agentApiType), {}, { messageId, rating }, false)
