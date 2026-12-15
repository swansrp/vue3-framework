<template>
  <div style="height: calc(100% - 34px); overflow: hidden; display: flex; flex-direction: column;">
    <a-layout class="dept-permission-maintenance">
      <a-layout-sider
        class="dept-tree-wrap"
        width="400"
      >
        <div class="dept-tree-container">
          <div class="dept-tree-header">
            <div class="header-title-row">
              <h3 style="margin: 0;">
                组织结构树
              </h3>
              <AppScopeSelect size="small" />
              <a-button
                type="link"
                size="small"
                @click="refreshDeptTree"
              >
                <template #icon>
                  <ReloadOutlined />
                </template>
                刷新
              </a-button>
            </div>
            <div class="tree-options">
              <a-checkbox v-model:checked="deptMultiSelect">
                多选
              </a-checkbox>
              <span class="strictly-option">
                <span>独立选择</span>
                <a-switch
                  v-model:checked="deptCheckStrictly"
                  :disabled="!deptMultiSelect"
                  size="small"
                  style="margin-left: 8px;"
                />
              </span>
            </div>
            <a-input-search
              v-model:value="searchKeyword"
              placeholder="请输入部门名称进行筛选"
              style="margin-top: 12px;"
              allow-clear
              @search="filterDeptTree"
              @change="filterDeptTree"
            />
          </div>
          <a-tree
            v-if="filteredDeptTreeData.length"
            :key="deptTreeKey"
            :checked-keys="deptMultiSelect ? selectedDeptKeys : undefined"
            :tree-data="filteredDeptTreeData"
            :default-expand-all="true"
            :show-line="true"
            :checkable="deptMultiSelect"
            :check-strictly="deptCheckStrictly"
            @select="onSelectDeptNode"
            @check="onCheckDeptNode"
          >
            <template #title="{ dataRef }">
              <span :class="{'selected-dept': !deptMultiSelect && selectedDeptId === dataRef.key}">
                {{ dataRef.title }}
              </span>
            </template>
          </a-tree>
          <a-empty
            v-else
            description="暂无匹配的组织结构"
          />
        </div>
      </a-layout-sider>

      <a-layout-content style="min-width: 710px">
        <a-tabs
          v-if="showPermissionTreeTab"
          v-model:active-key="activeTab"
          type="editable-card"
          hide-add
          style="height: 100%;"
          @change="tabChange"
        >
          <a-tab-pane
            :key="VIEW"
            tab="查看权限树"
            :closable="false"
          >
            <a-tree
              v-if="deptPermissionTreeData.length"
              :default-expand-all="true"
              :show-line="true"
              :tree-data="deptPermissionTreeData"
            >
              <template #title="{ dataRef }">
                <Icon :icon="dataRef.icon" />{{ dataRef.title }}
              </template>
            </a-tree>
            <a-empty v-else />
          </a-tab-pane>
          <a-tab-pane
            :key="EDIT"
            tab="编辑权限树"
            :closable="false"
          >
            <BindTree
              v-model:checked-keys="deptTreeCheckedKeys"
              v-model:half-checked-keys="halfCheckedKeys"
              :tree-data="completePermissionTreeData"
              multiple
              :entity-ids="selectedDeptIds"
              :bind-api="bindDeptPermission"
              :unbind-api="unbindDeptPermission"
            />
          </a-tab-pane>
          <a-tab-pane
            :key="LINK"
            tab="关联用户"
            :closable="false"
          >
            <template v-if="isSingleDeptSelected">
              <UserPermission
                :current-user-group-info="{ id: selectedSingleDeptId, name: selectedSingleDeptName }"
                :render-bind-user-flag="renderBindUserFlag"
                :need-default-permission-select="true"
                type="dept"
                @import="handleImportUsers"
              />
            </template>
            <a-empty
              v-else
              description="关联用户功能仅支持单个部门，请只选择一个部门"
            />
          </a-tab-pane>
        </a-tabs>
        <div v-else>
          <a-empty description="请从组织结构树中选择部门以查看或编辑部门权限" />
        </div>
      </a-layout-content>
    </a-layout>

    <upload-file
      ref="uploadFileModal"
      :upload-param="uploadParam"
      excel-parse-url="/dept/user/excel"
      @after-confirm="handleAfterImportConfirm"
    />
  </div>
</template>

<script lang="ts" setup>
import { ReloadOutlined } from '@ant-design/icons-vue'
import { DataNode } from 'ant-design-vue/es/vc-tree/interface'
import { Ref } from 'vue'
import { useRoute } from 'vue-router'

import AppScopeSelect from '../AppScopeSelect.vue'

import { bindDeptPermission, getDeptTree, getDeptPermissionListById, getDeptPermissionTree, unbindDeptPermission } from '@/framework/apis/admin/deptPermission'
import { getCompletePermissionTree } from '@/framework/apis/admin/navEdit'
import { BindTree } from '@/framework/components/common/Panel'
import UserPermission from '@/framework/components/common/userPermission/index.vue'
import { EDIT, LINK, VIEW } from '@/framework/utils/constant'

let deptTreeData: Ref<Array<DataNode>> = ref([])
let filteredDeptTreeData: Ref<Array<DataNode>> = ref([])
let searchKeyword: Ref<string> = ref('')
let selectedDeptId: Ref<string> = ref('')
let selectedDeptKeys: Ref<string[] | { checked: string[]; halfChecked: string[] }> = ref([])
// 多选模式：默认开启
let deptMultiSelect: Ref<boolean> = ref(true)

// 监听多选模式变化，清空选中状态
watch(deptMultiSelect, (newVal, oldVal) => {
  if (newVal !== oldVal) {
    // 清空选中状态
    selectedDeptKeys.value = []
    selectedDeptId.value = ''
    showPermissionTreeTab.value = false
    deptTreeCheckedKeys.value = []
    halfCheckedKeys.value = []
  }
})
// 左侧部门树独立选择：默认关闭（非独立选择，父子联动）
let deptCheckStrictly: Ref<boolean> = ref(false)
let deptTreeKey: Ref<number> = ref(0)
let completePermissionTreeData: Ref<Array<DataNode>> = ref([])
// 绑定树组件要求 string[] | number[] 二者其一, 权限键本项目恒为字符串 ⇒ 统一 string[]
let deptTreeCheckedKeys: Ref<string[]> = ref([])
let halfCheckedKeys: Ref<string[]> = ref([])
let deptPermissionTreeData: Ref<Array<DataNode>> = ref([])
let showPermissionTreeTab: Ref<boolean> = ref(false)
let renderBindUserFlag: Ref<number> = ref(0)
let selectedDeptName: Ref<string> = ref('')
// 当前选中的 tab
let activeTab: Ref<string> = ref(VIEW)

// 存储每个部门的权限列表（多选模式用）
let deptPermissionMap: Ref<Map<string, string[]>> = ref(new Map())

// 计算属性：获取选中的部门ID数组
const selectedDeptIds = computed(() => {
  if (deptMultiSelect.value) {
    return Array.isArray(selectedDeptKeys.value)
      ? selectedDeptKeys.value
      : (selectedDeptKeys.value as { checked: string[] }).checked
  } else {
    return selectedDeptId.value ? [selectedDeptId.value] : []
  }
})

// 计算属性：是否只选中了一个部门（单选模式或多选模式只选一个）
const isSingleDeptSelected = computed(() => selectedDeptIds.value.length === 1)

// 计算属性：获取单个选中部门的ID（用于关联用户功能）
const selectedSingleDeptId = computed(() => {
  if (deptMultiSelect.value) {
    return selectedDeptIds.value[0] || ''
  }
  return selectedDeptId.value
})

// 计算属性：获取单个选中部门的名称（用于关联用户功能）
const selectedSingleDeptName = computed(() => {
  if (isSingleDeptSelected.value) {
    // 多选模式下需要从树数据中查找名称
    if (deptMultiSelect.value && selectedSingleDeptId.value) {
      const findNodeName = (nodes: DataNode[], targetKey: string): string => {
        for (const node of nodes) {
          if (node.key === targetKey) {
            return String(node.title || '')
          }
          if (node.children && node.children.length > 0) {
            const result = findNodeName(node.children as DataNode[], targetKey)
            if (result) return result
          }
        }
        return ''
      }
      return findNodeName(filteredDeptTreeData.value, selectedSingleDeptId.value)
    }
    return selectedDeptName.value
  }
  return ''
})

const uploadFileModal = ref()
const uploadParam = computed(() => ({
  deptId: selectedDeptId.value,
  deptName: selectedDeptName.value
}))

// 刷新部门树
const refreshDeptTree = () => {
  searchKeyword.value = ''
  selectedDeptKeys.value = []
  selectedDeptId.value = ''
  showPermissionTreeTab.value = false
  deptTreeCheckedKeys.value = []
  halfCheckedKeys.value = []
  deptTreeKey.value += 1
  loadDeptTree()
}

// 筛选部门树
const filterDeptTree = () => {
  if (!searchKeyword.value.trim()) {
    filteredDeptTreeData.value = [...deptTreeData.value]
    return
  }

  const keyword = searchKeyword.value.toLowerCase().trim()
  filteredDeptTreeData.value = filterTreeNodes(deptTreeData.value, keyword)
}

// 递归筛选树节点
const filterTreeNodes = (nodes: DataNode[], keyword: string): DataNode[] => {
  return nodes.filter(node => {
    // 检查当前节点是否匹配
    const isMatch = node.title?.toString().toLowerCase().includes(keyword)

    // 检查子节点是否有匹配的
    let hasMatchingChildren = false
    if (node.children && node.children.length > 0) {
      const filteredChildren = filterTreeNodes(node.children as DataNode[], keyword)
      if (filteredChildren.length > 0) {
        hasMatchingChildren = true
        // 更新当前节点的子节点为筛选后的结果
        node.children = filteredChildren
      }
    }

    // 返回当前节点匹配或者有匹配的子节点
    return isMatch || hasMatchingChildren
  })
}

const onSelectDeptNode = (selectedKeys: any[], _e: { node: DataNode }) => {
  if (selectedKeys.length === 0) return

  const deptId = String(selectedKeys[0])
  selectedDeptId.value = deptId
  selectedDeptName.value = String(_e.node.title || '')

  // 单选模式
  if (!deptMultiSelect.value) {
    showPermissionTreeTab.value = true
    // 根据当前 tab 加载对应数据，不切换 tab
    loadTabData(deptId)
  }
}

// 根据当前 tab 加载对应数据
const loadTabData = (deptId: string) => {
  const currentTab = activeTab.value
  if (currentTab === VIEW) {
    renderDeptPermissionTree(deptId)
  } else if (currentTab === EDIT) {
    renderEditDeptPermissionTree(deptId)
  } else if (currentTab === LINK) {
    renderBindUserFlag.value += 1
  }
}

// 多选模式下勾选部门节点
// 树组件回调给 Key[](string|number) 或半选结构, 两种形态都收
const onCheckDeptNode = (checked: any, _e: any) => {
  // 根据 check-strictly 模式获取实际的 checked 数组
  const checkedArr: any[] = Array.isArray(checked) ? checked : checked.checked

  selectedDeptKeys.value = checked

  if (checkedArr.length === 0) {
    showPermissionTreeTab.value = false
    deptTreeCheckedKeys.value = []
    halfCheckedKeys.value = []
    return
  }

  showPermissionTreeTab.value = true
  // 加载所有选中部门的权限
  loadMultipleDeptPermissions(checkedArr)
}

// 加载多个部门的权限并计算选中/半选状态
const loadMultipleDeptPermissions = async (deptIds: string[]) => {
  deptPermissionMap.value = new Map()

  // 并行加载所有部门的权限
  const promises = deptIds.map(deptId =>
    getDeptPermissionListById(deptId).then(res => {
      const keys = res.payload.map((record: DataNode) => Number(record.key))
      deptPermissionMap.value.set(deptId, keys)
      return keys
    })
  )

  await Promise.all(promises)

  // 计算选中状态：所有部门都有的权限
  // 计算半选状态：部分部门有的权限
  // 权限键是字符串(与 deptPermissionMap 的值同型)
  const allPermissionKeys = new Set<string>()
  deptPermissionMap.value.forEach(keys => {
    keys.forEach(key => allPermissionKeys.add(key))
  })

  const checkedKeys: string[] = []
  const halfKeys: string[] = []
  const deptCount = deptIds.length

  allPermissionKeys.forEach(key => {
    let count = 0
    deptPermissionMap.value.forEach(keys => {
      if (keys.includes(key)) count++
    })
    if (count === deptCount) {
      checkedKeys.push(key)
    } else if (count > 0) {
      halfKeys.push(key)
    }
  })

  deptTreeCheckedKeys.value = checkedKeys
  halfCheckedKeys.value = halfKeys
}

// 应用上下文（方案B 棒6）：route.query.appCode 有值＝该应用作用域；无值/空＝平台自身（NULL）
const route = useRoute()
const appCode = computed(() => (typeof route.query.appCode === 'string' && route.query.appCode) || '')

const renderDeptPermissionTree = (deptId: string) =>
  getDeptPermissionTree(deptId, appCode.value).then(res => deptPermissionTreeData.value = res.payload)

const renderEditDeptPermissionTree = (deptId: string) =>
  getDeptPermissionListById(deptId)
    .then(res => deptTreeCheckedKeys.value = res.payload.map((record: DataNode) => Number(record.key)))

const tabChange = (key: any) => {
  const keyStr = String(key)
  if (!selectedDeptId.value) return

  if (keyStr === VIEW) renderDeptPermissionTree(selectedDeptId.value)
  else if (keyStr === EDIT) renderEditDeptPermissionTree(selectedDeptId.value)
  else if (keyStr === LINK) renderBindUserFlag.value += 1
}

const handleImportUsers = () => {
  uploadFileModal.value?.showUploadDialogBox('.xlsx')
}

const handleAfterImportConfirm = () => {
  renderBindUserFlag.value += 1
}

const loadDeptTree = () => {
  getDeptTree().then((res: any) => {
    deptTreeData.value = res.payload || []
    // 初始化筛选数据
    filteredDeptTreeData.value = [...deptTreeData.value]
  })
}

onMounted(() => {
  loadDeptTree()
  getCompletePermissionTree(appCode.value).then(res => {
    completePermissionTreeData.value = res.payload
  })
})

// 🔴 应用切换必须页内 watch（M-11）：重载可授予的完整树；已有选中部门则按当前模式重载其权限数据
watch(() => route.query.appCode, () => {
  getCompletePermissionTree(appCode.value).then(res => {
    completePermissionTreeData.value = res.payload
  })
  if (!showPermissionTreeTab.value) return
  if (deptMultiSelect.value) {
    const checkedArr = Array.isArray(selectedDeptKeys.value)
      ? selectedDeptKeys.value
      : (selectedDeptKeys.value as { checked: string[] }).checked
    if (checkedArr.length) loadMultipleDeptPermissions(checkedArr)
  } else if (selectedDeptId.value) {
    loadTabData(selectedDeptId.value)
  }
})

</script>

<style scoped>
.header-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.header-title-row h3 {
  flex: 0 0 auto;
  white-space: nowrap;
}

/* 应用切换器收进「组织结构树」头部（刷新前），压缩下拉宽度避免挤爆 400px 侧栏 */
.header-title-row :deep(.app-scope) {
  flex: 0 1 auto;
  min-width: 0;
  margin-left: auto;
}

.header-title-row :deep(.app-scope-select) {
  width: 150px;
}

.dept-tree-wrap {
  background: var(--bg-elevated);
  border-right: 1px solid var(--border-subtle);
  height: 100%;
}

.dept-tree-wrap :deep(.ant-layout-sider-children) {
  height: 100%;
}

.dept-tree-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.dept-tree-header {
  flex-shrink: 0;
  background: var(--bg-elevated);
  padding: 16px;
  border-bottom: 1px solid var(--border-subtle);
}

.tree-options {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 12px;
}

.strictly-option {
  display: flex;
  align-items: center;
}

.dept-tree-container :deep(.ant-tree) {
  padding: 16px;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
}

.dept-tree-container :deep(.ant-empty) {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  min-height: 0;
}

.dept-permission-maintenance {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

:deep(.dept-permission-maintenance .ant-layout-content){
  height: 100%;
  padding: 20px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

/* 没有 tabs 时 empty 状态居中 */
:deep(.dept-permission-maintenance .ant-layout-content > div:not(.ant-tabs)) {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

/* 查看权限树 tab 中的树独立滚动 */
:deep(.ant-tabs-tabpane > .ant-tree) {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}

:deep(.ant-tabs-tabpane > .ant-empty) {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  min-height: 0;
}

/* 关联用户 tab 中的 ant-spin 结构 */
:deep(.ant-tabs-tabpane > .ant-spin-nested-loading) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

:deep(.ant-tabs-tabpane > .ant-spin-nested-loading > .ant-spin-container) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

:deep(.ant-tabs) {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

:deep(.ant-tabs-content-holder) {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

:deep(.ant-tabs-content) {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

:deep(.ant-tabs-tabpane) {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
}

:deep(.bind-tree-container) {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.selected-dept {
  font-weight: bold;
  color: #1890ff;
}

:deep(.ant-tree-node-selected) {
  background-color: #e6f7ff !important;
}

.tag-box {
  height: 480px;
  overflow: auto;
}
</style>
