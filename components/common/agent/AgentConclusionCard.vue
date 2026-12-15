<!--
 * AgentConclusionCard —— 终态结论卡（两栈单源，S5）
 *
 * 渲染＝白卡＋左 3px 状态色标（finish=success / error=error / stopped=border 基色）
 * ＋标题行（状态色图标＋title＋可选全程时长 totalText）＋正文 markdown（净化后 v-html，含圈号分行兜底）
 * ＋悬停操作条（2026-12-02 用户口径：评价/复制/回复时间只悬停显示，移开 5 秒后收起）。
 *
 * 消费方：AgentPane（气泡栈终态/每轮结论）与 agentChat/index.vue（旧面板终态）——
 * 原本两处文案逐字相同的结论现在同源渲染。样式类沿用 styles.css 的
 * .bidr-agent-conclusion*（组件自带 import，任何宿主都吃到；AgentPane 工作台形态的
 * 覆盖段靠全局选择器 .bidr-agent-pane.is-workbench 前缀继续生效）。
-->
<template>
  <div
    class="bidr-agent-conclusion"
    :class="`is-${kind}`"
    @mouseenter="onCardEnter"
    @mouseleave="onCardLeave"
  >
    <div class="bidr-agent-conclusion__title">
      <CheckCircleFilled v-if="kind === 'finish'" />
      <CloseCircleFilled v-else-if="kind === 'error'" />
      <StopOutlined v-else />
      <span>{{ title }}</span>
      <!-- 全程时长（棒1 全程三口径之一）：消费方算好传入（如「2分41秒」），11px tertiary 顶右 -->
      <span
        v-if="totalText"
        class="bidr-agent-conclusion__total"
      >全程 {{ totalText }}</span>
    </div>
    <div
      v-if="text"
      class="bidr-agent-conclusion__text is-md"
      v-html="mdHtml"
    ></div>

    <!-- 操作条：悬停显形、移开 5 秒收起（用户口径）；触屏无 hover 时恒显 -->
    <div
      class="bidr-agent-conclusion__foot"
      :class="{ 'is-visible': footVisible }"
    >
      <template v-if="ratingable">
        <span
          class="bidr-agent-conclusion__act"
          :class="{ 'is-active': ratingValue === 'like' }"
          title="有帮助"
          @click="emit('rate', 'like')"
        >
          <LikeOutlined />
        </span>
        <span
          class="bidr-agent-conclusion__act is-dislike"
          :class="{ 'is-active': ratingValue === 'dislike' }"
          title="没帮助"
          @click="emit('rate', 'dislike')"
        >
          <DislikeOutlined />
        </span>
      </template>
      <span
        class="bidr-agent-conclusion__act is-copy"
        :class="{ 'is-disabled': !text }"
        title="复制结论"
        @click="onCopy"
      >
        <CopyOutlined />
        <span class="bidr-agent-conclusion__act-text">复制</span>
      </span>
      <span class="bidr-agent-conclusion__foot-spacer"></span>
      <span
        v-if="time"
        class="bidr-agent-conclusion__time"
      >{{ time }}</span>
    </div>
  </div>
</template>

<script lang="ts" setup>
import {
  CheckCircleFilled,
  CloseCircleFilled,
  CopyOutlined,
  DislikeOutlined,
  LikeOutlined,
  StopOutlined
} from '@ant-design/icons-vue'
import { message } from 'ant-design-vue'
import { computed, onBeforeUnmount, ref } from 'vue'

import { breakBeforeCircledItems, markdownOf } from './markdown'

import './styles.css'

interface Props {
  /** 终态种类：finish＝任务完成 / error＝任务失败 / stopped＝已停止 */
  kind: 'finish' | 'error' | 'stopped'
  /** 标题（如「任务完成」） */
  title: string
  /** 正文（markdown；summary/error 落库文本，渲染前经共享管线净化） */
  text?: string
  /** 全程时长文案（可选；startedAt→endedAt 由消费方算好传入，如「2分41秒」） */
  totalText?: string
  /** 回复时间（可选；消费方格式化好的时分，悬停条右缘展示） */
  time?: string
  /** 是否显示评价钮（宿主接评价链路时才开） */
  ratingable?: boolean
  /** 本卡当前评价态（like/dislike/null） */
  ratingValue?: 'like' | 'dislike' | null
}

const props = withDefaults(defineProps<Props>(), {
  title: '',
  text: '',
  totalText: '',
  time: '',
  ratingable: false,
  ratingValue: null
})

const emit = defineEmits<{
  (e: 'rate', value: 'like' | 'dislike'): void
}>()

const mdHtml = computed(() => markdownOf(breakBeforeCircledItems(props.text || '')))

// ==================== 悬停操作条（进入即显；移开 5 秒后收起） ====================

/** 移开后收起延迟（用户口径 5s） */
const FOOT_HIDE_DELAY = 5000

const footVisible = ref(false)
let hideTimer: ReturnType<typeof setTimeout> | null = null

const clearHideTimer = () => {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

const onCardEnter = () => {
  clearHideTimer()
  footVisible.value = true
}

const onCardLeave = () => {
  clearHideTimer()
  hideTimer = setTimeout(() => {
    footVisible.value = false
    hideTimer = null
  }, FOOT_HIDE_DELAY)
}

onBeforeUnmount(clearHideTimer)

// ==================== 复制 ====================

const onCopy = async () => {
  const text = props.text || ''
  if (!text) {
    return
  }
  try {
    await navigator.clipboard.writeText(text)
    message.success('已复制')
  } catch {
    message.warning('复制失败，请手动选择文本')
  }
}
</script>