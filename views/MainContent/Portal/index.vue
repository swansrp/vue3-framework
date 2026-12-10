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
    <portal
      class="portal-page-body"
      :action-width="0"
      :show-search-tags="true"
      :table-id="tableId"
    />
  </div>
</template>

<script lang="ts" name="portal" setup>
import { Ref } from 'vue'
import { useRouter } from 'vue-router'

const { currentRoute } = useRouter()
const route = currentRoute.value
const pathArray = route.path.split('/')
const tableId: Ref<string> = ref(pathArray[pathArray.length - 1] as string)
const pageTitle = typeof route.meta.title === 'string' ? route.meta.title : ''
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
</style>
