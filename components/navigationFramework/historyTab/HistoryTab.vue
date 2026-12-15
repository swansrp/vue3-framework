<template>
  <div class="history-tags">
    <div class="tab-scroll-wrap">
      <div class="tab-list">
        <div
          v-for="item in tabs"
          :key="getTabKey(item)"
          class="tab-item"
          :class="{ 'tab-active': getTabKey(item) === activeKey }"
          @click="changeActivateKey(getTabKey(item))"
        >
          <span class="tab-title">{{ item.title }}</span>
          <button
            v-if="tabs.length > 1"
            class="tab-remove"
            @click.stop="removeTab(getTabKey(item))"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import router from '@/framework/router'
import pinia from '@/framework/store'
import { useNavigationStore } from '@/framework/store/navigation'

const navigationStore = useNavigationStore(pinia)

// 响应式获取标签数据
const tabs = computed(() => navigationStore.historyTabs)

// activeKey 双向绑定
const activeKey = computed({
  get: () => navigationStore.activeTabKey,
  set: (value: string) => {
    if (value && value !== navigationStore.activeTabKey) {
      changeActivateKey(value)
    }
  }
})

// 安全获取tab唯一标识
const getTabKey = (item: { key?: any; id?: any }): string => {
  return String(item.key ?? item.id)
}

// 删除tab
const removeTab = (targetKey: string | number) => {
  const stringKey = String(targetKey)
  const nextKey = navigationStore.removeHistoryTab(stringKey)

  if (!nextKey) {
    router.push('/')
  } else if (activeKey.value === stringKey) {
    changeActivateKey(nextKey)
  }
}

// 切换标签
const changeActivateKey = (key: string | number) => {
  console.log('[HistoryTab] click key:', key, 'tabs:', tabs.value.length)
  const targetTab = navigationStore.historyTabs.find(tab => tab.key === String(key))
  if (!targetTab) return

  router.push({
    path: targetTab.fullPath,
    ...(targetTab.query ? { query: targetTab.query as any } : {})
  })
}
</script>

<style>
/* ---- 容器（U125：融入海蓝工作台——透明底＋细分隔线，页签从箭头异形改胶囊族，
     与统一侧栏条目/日历选中格同一「选中＝海蓝实底(渐变)」语言） ---- */
.history-tags {
  height: 34px;
  padding: 0 16px;
  box-sizing: border-box;
  background: transparent;
  border-bottom: 1px solid var(--border-subtle);
  user-select: none;
  display: flex;
  align-items: center;
  margin: 0;
  position: relative;
  z-index: 5;
  /* U127：同左栏——文字色硬指向海蓝族实色，绕开 design-tokens 半透明黑劫持；开抗锯齿 */
  --ln-text-strong: #20242c;
  --ln-text: #4d5361;
  --ln-text-muted: #878e9c;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* ---- 滚动容器 ---- */
.tab-scroll-wrap {
  height: 100%;
  flex: 1;
  overflow-x: auto;
  overflow-y: hidden;
  display: flex;
  align-items: center;
}
.tab-scroll-wrap::-webkit-scrollbar {
  height: 0;
}

/* ---- Tab列表 ---- */
.tab-list {
  display: flex;
  align-items: center;
  height: 100%;
  gap: 0;
}

/* ---- 单个页签（U128：鱼骨形状回归＋海蓝配色——右箭头 |---> 基础形；
     相邻页签以 -10px 咬合、左凹槽透出前一枚箭尾，淡蓝底勾出连续鱼骨链。
     2026-11-29 用户「这个颜色不好看」：选中页签原吃 --nav-selected-bg/--nav-selected-shadow
     （classic 是给深侧栏选中 pill 的「凹陷按下」渐变＋内阴影），落浅色页签条上发闷——
     改吃主题品牌色干净渐变（accent-light→accent）＋轻投影，与切换器瓦片同款处理 ---- */
.tab-item {
  display: flex;
  align-items: center;
  height: 26px;
  padding: 0 26px 0 14px;
  background: var(--accent-soft, rgba(26, 99, 168, 0.06));
  cursor: pointer;
  flex-shrink: 0;
  position: relative;
  transition: background var(--transition-fast), box-shadow var(--transition-fast);
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%);
}

/* 非首个页签: >---> 左凹槽(右向)＋右箭头，左移 10px 咬合 */
.tab-item:not(:first-of-type) {
  margin-left: -10px;
  padding-left: 24px;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%, 10px 50%);
}

/* 末位页签: >----| 左凹槽＋右平直 */
.tab-item:last-of-type {
  padding-right: 14px;
  clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%, 10px 50%);
}

/* 首个页签: |---> 左平直＋右箭头（放最后确保单页签时胜出） */
.tab-item:first-of-type {
  margin-left: 0;
  padding-left: 14px;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%);
}

/* 悬停：海蓝纱加深（鱼骨形状显形） */
.tab-item:hover {
  background: var(--accent-mid, rgba(26, 99, 168, 0.12));
}

/* 激活：主题色实底（鱼骨主刺），白字＋轻投影。
   2026-11-29 用户「颜色没跟着走」：accent-light 打头的渐变视觉仍是亮蓝，湖蓝主体感弱——
   改 accent 实底打底＋轻明暗罩出体积（顶部微提亮/尾部微压暗），湖蓝真正占主 */
.tab-item.tab-active {
  background: linear-gradient(112deg, rgba(255, 255, 255, 0.08), rgba(0, 0, 0, 0.16)), var(--accent, #1a63a8);
  box-shadow: 0 2px 8px var(--accent-glow, rgba(26, 99, 168, 0.35));
  z-index: 10;
}

/* ---- 标题 ---- */
.tab-title {
  color: var(--ln-text);
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 140px;
  line-height: 1.3;
  transition: color var(--transition-fast);
}
.tab-item:hover .tab-title {
  color: var(--ln-text-strong);
}
.tab-item.tab-active .tab-title {
  /* 选中页签是主题色实底 ⇒ 文字必须走独立白字令牌：--nav-selected-color 是侧栏浅底 pill 的语义，
     浅色主题里是深蓝（墨枢 #0049b0），压在实底上会隐形（2026-12-14 用户点名） */
  color: var(--history-tab-active-color, #fff);
  font-weight: 550;
}

/* ---- 关闭按钮 ---- */
.tab-remove {
  margin-left: 4px;
  color: var(--ln-text-muted);
  transition: all var(--transition-fast);
  border-radius: 50%;
  width: 14px;
  height: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  line-height: 1;
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 0;
  order: 1;
}
.tab-remove:hover {
  color: var(--danger);
  background: var(--danger-soft);
}
/* 激活页签上的关闭钮：白系 */
.tab-item.tab-active .tab-remove {
  color: rgba(255, 255, 255, 0.85);
}
.tab-item.tab-active .tab-remove:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.22);
}

/* ---- 响应式 ---- */
@media (max-width: 768px) {
  .history-tags {
    height: 32px;
    padding: 0 8px;
  }
  .tab-item {
    height: 22px;
  }
  .tab-title {
    font-size: 12px;
  }
}
</style>
