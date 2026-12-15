<template>
  <div
    class="portal-page"
    :class="{ 'portal-page-bare': !pageTitle }"
  >
    <div
      v-if="pageTitle"
      class="portal-page-header"
    >
      <span class="portal-page-title">{{ pageTitle }}</span>
    </div>
    <a-tabs
      v-if="tabList.length"
      v-model:active-key="activeTab"
      class="portal-page-tabs"
    >
      <a-tab-pane
        v-for="tab in tabList"
        :key="tab.tableId"
        :tab="tab.label"
      >
        <portal
          class="portal-page-body"
          :action-width="0"
          :base-domain="baseDomain"
          :show-loading="true"
          :show-search-tags="true"
          :table-id="tab.tableId"
        />
      </a-tab-pane>
    </a-tabs>
    <portal
      v-else
      class="portal-page-body"
      :action-width="0"
      :base-domain="baseDomain"
      :show-loading="true"
      :show-search-tags="true"
      :table-id="tableId"
    />
  </div>
</template>

<script lang="ts" name="portal" setup>
import { Ref } from 'vue'
import { useRouter } from 'vue-router'

import { getEnvTitlePrefix } from '@/framework/utils/common'

const { currentRoute } = useRouter()
const route = currentRoute.value
const pathArray = route.path.split('/')
const tableId: Ref<string> = ref(pathArray[pathArray.length - 1] as string)
const pageTitle = typeof route.meta.title === 'string' ? route.meta.title : ''
// 菜单「路由参数」注入服务前缀（与 Insight/Agent 的 domain 口径同名），缺省回落 Portal 自身的 /erp
const baseDomain = typeof route.query.domain === 'string' && route.query.domain
  ? `/${route.query.domain}`
  : undefined

// tabs=页签名:表编码,页签名:表编码 —— 一个菜单挂多张 Portal 表；无该参数时页面行为与单表版一致
const tabList = computed(() => {
  const raw = Array.isArray(route.query.tabs) ? route.query.tabs.join(',') : route.query.tabs
  return String(raw || '')
    // 该字段是后台人手填的，全角分隔符与零散空格都得认
    .replace(/[：]/g, ':')
    .replace(/[，]/g, ',')
    .split(',')
    .map(item => item.trim())
    .filter(Boolean)
    .map(item => {
      const at = item.indexOf(':')
      if (at === -1) return { tableId: item, label: item }
      const label = item.slice(0, at).trim()
      const code = item.slice(at + 1).trim()
      return { tableId: code, label: label || code }
    })
    .filter(tab => tab.tableId)
})
const activeTab = ref(tabList.value[0]?.tableId || '')

// 未激活页签是 display:none，期间若发生 window resize，Portal 会按 0 高量表；
// 切回来时它不会再自测，故补发一次 resize 走它自身的重测链路
watch(activeTab, () => {
  nextTick(() => window.dispatchEvent(new Event('resize')))
})

// 多表页把页面名写进浏览器标题（单表页维持原状，标题仍是应用名）
onMounted(() => {
  if (tabList.value.length && pageTitle) {
    document.title = getEnvTitlePrefix() + pageTitle
  }
})
</script>

<style scoped>
/* Portal 根节点满高＝calc(100% - 70px)（34 页签条 + 36 底部余量）。
   这里把页面拆成「标题条 36px + 表格区」，表格区高度与原 calc(100% - 70px) 完全一致，
   仅用掉原本空着的 36px，表格高度与页面滚动行为都不变 */
.portal-page {
  height: calc(100% - 34px);
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* 无标题时（菜单未配 title 的直连路由）退回原满高公式，表格高度零变化 */
.portal-page-bare {
  height: calc(100% - 70px);
}

.portal-page-header {
  flex: 0 0 36px;
  display: flex;
  align-items: center;
  padding: 0 16px;
}

.portal-page-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.2px;
  line-height: 36px;
  color: var(--text-primary);
}

.portal-page-title::before {
  content: '';
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: var(--accent);
}

/* Portal 根节点自带 height，在 flex 列里由 flex-basis 接管，改按剩余空间分配 */
.portal-page-body {
  flex: 1 1 0%;
  min-height: 0;
}

/* 多表页：滚动只留 Portal 一层，页签链路逐层收缩，不给页面顶出第二条滚动条 */
.portal-page-tabs {
  flex: 1 1 0%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.portal-page-tabs :deep(> .ant-tabs-nav) {
  margin: 0;
  padding: 0 12px;
  background: transparent;
  border-bottom: 1px solid var(--border-subtle);
}

.portal-page-tabs :deep(> .ant-tabs-nav::before) {
  display: none;
}

.portal-page-tabs :deep(.ant-tabs-nav-list) {
  gap: 0;
}

.portal-page-tabs :deep(.ant-tabs-nav .ant-tabs-tab) {
  margin: 0 !important;
  padding: 10px 24px !important;
  border: none !important;
  border-radius: 0 !important;
  background: transparent !important;
  color: var(--text-secondary) !important;
  font-size: 14px;
}

.portal-page-tabs :deep(.ant-tabs-nav .ant-tabs-tab:hover) {
  background: linear-gradient(to top, var(--accent-mid), transparent) !important;
  color: var(--text-primary) !important;
}

.portal-page-tabs :deep(.ant-tabs-nav .ant-tabs-tab.ant-tabs-tab-active) {
  background: linear-gradient(to top, var(--accent-soft) 0%, var(--accent-mid) 40%, transparent 100%) !important;
  color: var(--text-primary) !important;
}

/* antd 会把颜色直接写在 tab-btn 上，强制跟随页签态 */
.portal-page-tabs :deep(.ant-tabs-nav .ant-tabs-tab .ant-tabs-tab-btn) {
  color: inherit !important;
}

.portal-page-tabs :deep(.ant-tabs-nav .ant-tabs-tab.ant-tabs-tab-active .ant-tabs-tab-btn) {
  color: var(--text-primary) !important;
  font-weight: 600;
}

.portal-page-tabs :deep(.ant-tabs-nav .ant-tabs-ink-bar) {
  background: linear-gradient(90deg, var(--accent), var(--accent-light), var(--accent)) !important;
  height: 2px !important;
  border-radius: 2px !important;
}

.portal-page-tabs :deep(> .ant-tabs-content-holder) {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.portal-page-tabs :deep(.ant-tabs-content) {
  height: 100%;
}

.portal-page-tabs :deep(.ant-tabs-tabpane) {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
</style>
