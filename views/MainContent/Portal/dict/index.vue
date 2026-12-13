<template>
  <div class="dict-container">
    <a-tabs
      v-model:active-key="activeTab"
      type="card"
    >
      <a-tab-pane
        key="sysDict"
        tab="系统字典"
      >
        <portal
          :bind-tabs="dictBindTabs"
          list-mode
          single-select
          table-id="SysDictType"
          hide-admin-jump
        />
      </a-tab-pane>
      <a-tab-pane
        key="bizDict"
        tab="业务字典"
      >
        <BizDictPanelManage />
      </a-tab-pane>
      <a-tab-pane
        key="treeDict"
        tab="树形字典"
      >
        <DictTreePanel />
      </a-tab-pane>
      <a-tab-pane
        key="dynamicDict"
        tab="动态字典"
      >
        <DynamicDict />
      </a-tab-pane>
    </a-tabs>
  </div>
</template>

<script lang="ts" setup>
import { ref } from 'vue'

import DynamicDict from './components/DynamicDict.vue'

import type { PortalBindType } from '@/framework/components/common/Portal/bind/type'
import BizDictPanelManage from '@/framework/views/MainContent/Portal/dict/components/DictPanel.vue'
import DictTreePanel from '@/framework/views/MainContent/Portal/dict/components/DictTreePanel.vue'

const activeTab = ref('sysDict')

const dictBindTabs = ref<Array<PortalBindType>>([
  {
    bindType: '0',
    title: '字典条目',
    tableId: 'SysDict',
    showBind: false,
    bindFieldProperty: 'dictName',
    defaultSortColumn: [{ property: 'dictName', type: 0 }, { property: 'dictSort', type: 0 }]
  }
])
</script>

<style scoped>
.dict-container {
  padding-left: 4px;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.dict-container :deep(.ant-tabs) {
  height: 100%;
}

.dict-container :deep(.ant-tabs-content-holder) {
  flex: 1;
  overflow: auto;
}
</style>
