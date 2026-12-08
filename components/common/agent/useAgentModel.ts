/**
 * useAgentModel —— 页面级「模型切换」引擎（framework 通用件，2026-12-02 从 useAgentWorkbench 抽出）
 *
 * 单一正源：候选清单与生效模型都来自 `GET /api/agent/model`（棒3 契约 payload={model, models?}）。
 * 三类消费方共用——AgentWorkbench（工作台开箱形态）、监理日志 / 旁站记录（各自 useCoreSession）：
 * 只要渲染 AgentPane/Composer，就能经本件拿到「点模型名出候选列表 + 切换」的同一套行为。
 *
 * 🔴 纯框架件：零业务常量；models 未配（老后端/出厂留空）＝modelNames 空＝切换入口不渲染，
 * effectiveModel 回落只读小字。发起链的业务 payload 由宿主自持，本件只通过
 * {@link UseAgentModelReturn#applyToPayload} 追加框架自有键 `modelName`（业务键空间不受影响）。
 */
import { message as antMessage } from 'ant-design-vue'
import { Ref, ComputedRef, computed, ref } from 'vue'

import { getAgentModelInfo, sessionResume, sessionStatus } from '@/framework/apis/agent'

/** 模型信息契约：model=当前生效；models=候选清单（未配不带该键） */
export interface AgentModelInfo {
  model: string
  models?: string[]
}

export interface UseAgentModelOptions {
  /**
   * 当前会话句柄（每帧现取）：空＝地面态，选定只记入本地、随发起 payload 走；
   * 非空＝会话态，切换按 RUNNING/非 RUNNING 分流（RUNNING 仅记选，非 RUNNING 走 resume 携 modelName）。
   */
  sessionId: () => string | null | undefined
}

export interface UseAgentModelReturn {
  /** 原始模型信息（含候选清单）。Ref 壳口径：宿主经 reactive() 消费自动解包为裸值 */
  modelInfo: Ref<AgentModelInfo>
  /** 用户选定模型（未选＝undefined） */
  selectedModel: Ref<string | undefined>
  /** 生效模型名（Composer/AgentPane 展示与切换入口文案数据源） */
  effectiveModel: ComputedRef<string>
  /** 候选模型名（空＝切换入口不渲染，纯展示小字） */
  modelNames: ComputedRef<string[]>
  /** 拉取模型信息（失败静默清空＝入口不渲染，不弹错） */
  loadModelInfo: () => Promise<void>
  /** 点选候选模型：地面态记选；会话态 RUNNING 记选＋提示，否则 resume 即时生效 */
  selectModel: (name: string) => Promise<void>
  /** 把记选落进发起 payload（框架键 modelName；未选原样返回） */
  applyToPayload: (payload: Record<string, any>) => Record<string, any>
  /** 清空记选（新对话/切换会话复位用） */
  resetSelectedModel: () => void
}

export function useAgentModel(options: UseAgentModelOptions): UseAgentModelReturn {
  const modelInfo = ref<AgentModelInfo>({ model: '' })
  const selectedModel = ref<string | undefined>(undefined)

  /** 生效模型名：选定优先，回落后端当前生效值 */
  const effectiveModel = computed(() => selectedModel.value || modelInfo.value.model || '')
  /** 候选清单（models 未配＝空＝切换入口不渲染） */
  const modelNames = computed<string[]>(() => modelInfo.value.models || [])

  const loadModelInfo = async () => {
    try {
      const info = await getAgentModelInfo()
      modelInfo.value = {
        model: (info?.model || '').trim(),
        models: Array.isArray(info?.models) ? info.models : undefined
      }
    } catch {
      // 历史/模型信息是增强面：失败静默＝入口不渲染，页面不报错
      modelInfo.value = { model: '' }
    }
  }

  const applyToPayload = (payload: Record<string, any>): Record<string, any> =>
    selectedModel.value ? { ...payload, modelName: selectedModel.value } : payload

  const resetSelectedModel = () => {
    selectedModel.value = undefined
  }

  /**
   * 模型切换（RUNNING 期不发 resume）：
   * - 地面态（无会话）→ 仅记选，随发起 payload 走；
   * - 会话态非 RUNNING → resume 携 modelName（服务端白名单校验，sticky 到后续轮）；
   * - 会话态 RUNNING → 仅记选＋提示「本轮结束后生效」（RUNNING 期不发 resume，防引擎控制键被误消费）。
   */
  const selectModel = async (name: string) => {
    const target = (name || '').trim()
    if (!target) return
    const sid = options.sessionId()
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

  return {
    modelInfo,
    selectedModel,
    effectiveModel,
    modelNames,
    loadModelInfo,
    selectModel,
    applyToPayload,
    resetSelectedModel
  }
}