<template>
  <div class="wrapper">
    <div class="app-scope-bar">
      <AppScopeSelect />
    </div>
    <a-layout style="flex: 1 1 auto; min-height: 0; background-color: var(--bg-elevated)">
      <a-layout-sider
        class="user-group-category-list-wrapper"
        width="280"
        theme="light"
      >
        <a-list
          :data-source="userGroupCategory"
          bordered
          class="user-group-category-list"
          size="small"
        >
          <template #renderItem="{ item, index }">
            <a-list-item
              :class="{'activate-item': activateDictItem === index}"
              @click="getCurrentUserGroupCategory(item.id, index)"
            >
              <a-dropdown :trigger="['contextmenu']">
                <span>{{ item.name }}</span>
                <template #overlay>
                  <a-menu @click="({ key: menuKey }) => onGroupTypeContextMenuClick(item, menuKey)">
                    <a-menu-item key="1">
                      <a-popconfirm
                        title="确定要删除该用户组类型吗？"
                        @confirm="handleDeleteGroupType(item.id)"
                      >
                        <span style="color: red">删除用户组类型</span>
                      </a-popconfirm>
                    </a-menu-item>
                  </a-menu>
                </template>
              </a-dropdown>
            </a-list-item>
          </template>
          <template #header>
            <div class="group-category-header">
              <a-input-search
                v-model:value="inputUserGroupCategoryName"
                enter-button
                placeholder="请输入用户组类别名称"
                size="small"
                @search="onSearchUserGroupCategory"
              />
              <a-button
                size="small"
                type="primary"
                @click="addGroupTypeVisible = true"
              >
                新增
              </a-button>
              <a-tooltip title="导入用户组类型（同 id 类型已存在则整体替换）">
                <a-button
                  size="small"
                  @click="importFileInputRef?.click()"
                >
                  导入
                </a-button>
              </a-tooltip>
              <input
                ref="importFileInputRef"
                type="file"
                accept=".json"
                style="display: none"
                @change="handleImportFileChange"
              />
            </div>
          </template>
        </a-list>
      </a-layout-sider>
      <a-layout-sider
        v-if="hasSelectUserGroupCategory"
        class="user-group-list-wrapper"
        width="400"
        theme="light"
      >
        <div>
          <div style="display: flex">
            <a-input
              v-model:value="inputUserGroupTreeRootNodeName"
              placeholder="请输入根节点名称"
              style="width: 160px;margin-right: 10px"
            />
            <a-button
              type="primary"
              @click="addUserGroupTreeRootNode"
            >
              添加根节点
            </a-button>
            <a-button
              style="margin-left: 8px"
              :loading="exporting"
              @click="handleExportGroupType"
            >
              导出
            </a-button>
          </div>
          <a-tree
            v-if="userGroupTreeData.length"
            :expanded-keys="userGroupExpandedKeys"
            :show-line="true"
            :tree-data="userGroupTreeData"
            draggable
            @expand="onGroupTreeExpand"
            @drop="onDrop"
            @select="selectUserGroup"
          >
            <template #title="{ dataRef }">
              <a-dropdown :trigger="['contextmenu']">
                <span>{{ dataRef.name }}</span>
                <template #overlay>
                  <a-menu @click="({ key: menuKey }) => onContextMenuClick(dataRef, menuKey)">
                    <a-menu-item key="1">
                      增加子用户组
                    </a-menu-item>
                    <a-menu-item key="2">
                      修改用户组名称
                    </a-menu-item>
                    <a-menu-item key="3">
                      <a-popconfirm
                        v-model:visible="popConfirmVisible"
                        title="确定要删除当前用户组吗？"
                        @confirm="handleDeleteCurrentUserGroup"
                      >
                        <template #icon>
                          <WarningFilled style="color: red;font-size: 21px;" />
                        </template>
                        <span style="color: red">删除当前用户组</span>
                      </a-popconfirm>
                    </a-menu-item>
                  </a-menu>
                </template>
              </a-dropdown>
            </template>
          </a-tree>
          <a-empty v-else />
        </div>
      </a-layout-sider>
      <a-layout-content
        v-if="hasSelectUserGroup"
        class="user-name-wrapper"
        style="padding: 20px;min-width: 720px"
      >
        <a-tabs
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
              v-if="groupPermissionTreeData.length"
              :default-expand-all="true"
              :show-line="true"
              :tree-data="groupPermissionTreeData"
            >
              <template #title="{ dataRef }">
                <Icon :icon="dataRef.icon" />{{ dataRef.title }}
              </template>
            </a-tree>
            <a-empty
              v-else
              description="该用户组暂无权限"
            />
          </a-tab-pane>
          <a-tab-pane
            :key="EDIT"
            tab="编辑权限树"
            :closable="false"
          >
            <BindTree
              v-model:checked-keys="groupTreeCheckedKeys"
              :tree-data="completePermissionTreeData"
              :entity-ids="currentUserGroupInfo.id ? [String(currentUserGroupInfo.id)] : []"
              :bind-api="bindGroupPermission"
              :unbind-api="unbindGroupPermission"
            />
          </a-tab-pane>
          <a-tab-pane
            :key="LINK"
            tab="关联用户"
            :closable="false"
          >
            <UserPermission
              :current-user-group-info="currentUserGroupInfo"
              :render-bind-user-flag="renderBindUserFlag"
              :need-default-permission-select="true"
              @import="handleImportUsers"
            />
          </a-tab-pane>
        </a-tabs>
      </a-layout-content>
    </a-layout>
    <dialog-box
      v-model:visible="addUserGroupNodeVisible"
      width="600px"
      title="新增用户组"
    >
      <add-and-edit-user-group @callback="handleAddUserGroupTreeNode" />
    </dialog-box>
    <dialog-box
      v-model:visible="editUserGroupNodeVisible"
      width="600px"
      title="编辑用户组"
    >
      <add-and-edit-user-group
        :name="currentUserGroupInfo.name"
        @callback="handleEditUserGroupTreeNode"
      />
    </dialog-box>

    <dialog-box
      v-model:visible="addGroupTypeVisible"
      width="500px"
      title="新增用户组类型"
    >
      <a-form layout="vertical">
        <a-form-item label="类型标识（英文，用作唯一id）">
          <a-input
            v-model:value="newGroupType.id"
            placeholder="如 PROJECT_GROUP"
          />
        </a-form-item>
        <a-form-item label="类型名称">
          <a-input
            v-model:value="newGroupType.name"
            placeholder="如 项目用户组"
          />
        </a-form-item>
        <div style="text-align: right">
          <a-button
            style="margin-right: 10px"
            @click="addGroupTypeVisible = false"
          >
            取消
          </a-button>
          <a-button
            type="primary"
            @click="handleAddGroupType"
          >
            确定
          </a-button>
        </div>
      </a-form>
    </dialog-box>

    <upload-file
      ref="uploadFileModal"
      :upload-param="uploadParam"
      excel-parse-url="/group/user/excel"
      @after-confirm="handleAfterImportConfirm"
    />
  </div>
</template>

<script lang="ts" setup>
import '@/framework/assets/css/userGroup.css'
import { WarningFilled } from '@ant-design/icons-vue'
import { Checkbox, message, Modal } from 'ant-design-vue'
import { Key } from 'ant-design-vue/es/table/interface'
import { AntTreeNodeDropEvent } from 'ant-design-vue/es/tree'
import { DataNode } from 'ant-design-vue/es/vc-tree/interface'
import * as _ from 'lodash'
import { Ref } from 'vue'
import { useRoute } from 'vue-router'


import AppScopeSelect from '../PermissionMaintenance/AppScopeSelect.vue'
import AddAndEditUserGroup from './addAndEditUserGroup/index.vue'

import {
  bindGroupPermission,
  getGroupPermissionListById,
  getGroupPermissionTree,
  unbindGroupPermission
} from '@/framework/apis/admin/groupPermission'
import { getCompletePermissionTree } from '@/framework/apis/admin/navEdit'
import {
  addUserGroupNode,
  addUserGroupType,
  deleteUserGroupNode,
  deleteUserGroupType,
  editUserGroupNode,
  exportUserGroupType,
  getUserGroupById,
  getUserGroupType,
  importUserGroupType,
  updateUserGroupNodeOrder,
  updateUserGroupNodePId
} from '@/framework/apis/admin/userGroup'
import DialogBox from '@/framework/components/common/dialogBox/DialogBox.vue'
import { BindTree } from '@/framework/components/common/Panel'
import UserPermission from '@/framework/components/common/userPermission/index.vue'
import { getDroppedData } from '@/framework/hooks/antTreeDropSort'
import { getAllParentNodes, getBrotherNodes } from '@/framework/utils/common'
import { downloadJsonConfig, readJsonFile } from '@/framework/utils/configTransfer'
import { EDIT, LINK, QUERY_INTERVAL, VIEW } from '@/framework/utils/constant'
import { IdName, IdNameArray } from '@/framework/utils/type'



let activateDictItem: Ref<number> = ref(-1)
let inputUserGroupCategoryName: Ref<string> = ref('')
let userGroupCategory: Ref<IdNameArray> = ref([])
let currentUserGroupCategoryId: Ref<string> = ref('')

let userGroupTreeData: Ref<Array<DataNode>> = ref([])
// 受控展开：展开状态存父组件，右侧绑定等操作导致树重挂载时收起状态不丢；每次加载数据时默认全展开
// 🔴 2026-11-30 修复：后端 UserGroupTreeItem.key 是 Long（JSON 数字），展开 keys 必须原样存取。
// 之前统一 String() 会让 antd 内部 expandedKeysSet.has(numberKey) 永不命中——树默认收起且点箭头无反应。
let userGroupExpandedKeys: Ref<Key[]> = ref([])
const collectGroupTreeKeys = (nodes: Array<DataNode>): Key[] =>
  nodes.flatMap(node => [node.key as Key, ...collectGroupTreeKeys((node.children || []) as Array<DataNode>)])
const onGroupTreeExpand = (keys: Key[]) => userGroupExpandedKeys.value = keys
let inputUserGroupTreeRootNodeName: Ref<string> = ref('')

let addUserGroupNodeVisible: Ref<boolean> = ref(false)
let editUserGroupNodeVisible: Ref<boolean> = ref(false)
let addGroupTypeVisible: Ref<boolean> = ref(false)
let newGroupType: Ref<{ id: string; name: string }> = ref({ id: '', name: '' })

let currentUserGroupInfo: Ref<IdName> = ref({ name: '', id: '' })

let popConfirmVisible:Ref<boolean> = ref(false)

let hasSelectUserGroup: Ref<boolean> = ref(false)
let hasSelectUserGroupCategory: Ref<boolean> = ref(false)

let renderBindUserFlag: Ref<number> = ref(0)

const uploadFileModal = ref()
const uploadParam = computed(() => ({
  groupType: currentUserGroupCategoryId.value,
  groupName: currentUserGroupInfo.value.name
}))

const importFileInputRef = ref()
let exporting: Ref<boolean> = ref(false)

// 权限树相关变量
let completePermissionTreeData: Ref<Array<DataNode>> = ref([])
// 树 v-model 回传形态随 checkStrictly 变化(Key[] 或 {checked,halfChecked}) ⇒ 宽松承接
let groupTreeCheckedKeys: Ref<any> = ref([])
let groupPermissionTreeData: Ref<Array<DataNode>> = ref([])


const renderUserGroupType = () => getUserGroupType(inputUserGroupCategoryName.value).then(res => userGroupCategory.value = res.payload)

const onSearchUserGroupCategory = renderUserGroupType

const handleAddGroupType = () => {
  if (!newGroupType.value.id || !newGroupType.value.name) {
    return message.error('类型标识和名称不能为空')
  }
  addUserGroupType(newGroupType.value).then(() => {
    addGroupTypeVisible.value = false
    newGroupType.value = { id: '', name: '' }
    renderUserGroupType()
  })
}

const handleDeleteGroupType = (id: string) => {
  deleteUserGroupType(id).then(() => {
    // 删除的是当前选中的类型时，重置选中状态
    if (currentUserGroupCategoryId.value === id) {
      currentUserGroupCategoryId.value = ''
      hasSelectUserGroupCategory.value = false
      hasSelectUserGroup.value = false
    }
    renderUserGroupType()
  })
}

const onGroupTypeContextMenuClick = (_item: IdName, _menuKey: string | number) => {
  // 右键菜单目前仅由 popconfirm 直接处理，预留扩展点
}

const onContextMenuClick = (data: IdName, menuKey: string | number) => {
  currentUserGroupInfo.value.name = data.name
  currentUserGroupInfo.value.id = data.id
  if (+menuKey === 1) addUserGroupNodeVisible.value = true
  else if (+menuKey === 2) editUserGroupNodeVisible.value = true
}

const addUserGroupTreeRootNode = () => {
  const name = inputUserGroupTreeRootNodeName.value
  if (!name) return message.error({ content: () => '请输入根节点名称后再提交！', style: { marginTop: '10vh' } })
  const type = currentUserGroupCategoryId.value
  const node = { name, type, pid: null }
  addUserGroupNode(node).then(renderUserGroupTree)
}

const handleAddUserGroupTreeNode = (name: string) => {
  const node = { name, type: currentUserGroupCategoryId.value, pid: currentUserGroupInfo.value.id }
  addUserGroupNode(node).then(renderUserGroupTree).then(() => addUserGroupNodeVisible.value = false)
}

const handleEditUserGroupTreeNode = (name: string) => {
  const node = { name, type: currentUserGroupCategoryId.value, id: currentUserGroupInfo.value.id }
  editUserGroupNode(node).then(renderUserGroupTree).then(() => editUserGroupNodeVisible.value = false)
}

const handleDeleteCurrentUserGroup = () =>
  deleteUserGroupNode(currentUserGroupInfo.value.id)
      .then(renderUserGroupTree).then(() => popConfirmVisible.value = false)
      .catch(() => popConfirmVisible.value = false)

const getCurrentUserGroupCategory = (id: string, index: number) => {
  activateDictItem.value = index
  currentUserGroupCategoryId.value = id
  renderUserGroupTree().then(() => hasSelectUserGroupCategory.value = true)
}

const selectUserGroup = (_: Key[], info: any) => {
  const { id, name } = info.node
  currentUserGroupInfo.value.name = name
  currentUserGroupInfo.value.id = id
  hasSelectUserGroup.value = true
  renderBindUserFlag.value += 1
  // 加载用户组权限
  renderGroupPermissionTree()
  renderEditGroupPermissionTree()
}

// 应用上下文（方案B 棒6）：route.query.appCode 有值＝该应用作用域；无值/空＝平台自身（NULL）
const route = useRoute()
const appCode = computed(() => (typeof route.query.appCode === 'string' && route.query.appCode) || '')

// 渲染用户组权限树
const renderGroupPermissionTree = () =>
  getGroupPermissionTree(String(currentUserGroupInfo.value.id), appCode.value).then(res => groupPermissionTreeData.value = res.payload)

const renderEditGroupPermissionTree = () =>
  getGroupPermissionListById(String(currentUserGroupInfo.value.id))
    .then(res => groupTreeCheckedKeys.value = res.payload.map((record: DataNode) => String(record.key)))

const tabChange = (key: any) => {
  const keyStr = String(key)
  if (keyStr === VIEW) renderGroupPermissionTree()
  else if (keyStr === EDIT) renderEditGroupPermissionTree()
  else if (keyStr === LINK) renderBindUserFlag.value += 1
}

const handleImportUsers = () => {
  uploadFileModal.value?.showUploadDialogBox('.xlsx')
}

const handleAfterImportConfirm = () => {
  renderBindUserFlag.value += 1
}

const countTransferNodes = (nodes: any[]): number =>
  nodes.reduce((sum: number, node: any) => sum + 1 + countTransferNodes(node.children || []), 0)

const countTransferUsers = (nodes: any[]): number =>
  nodes.reduce((sum: number, node: any) => sum + (node.users?.length || 0) + countTransferUsers(node.children || []), 0)

const stripTransferUsers = (nodes: any[]): any[] =>
  nodes.map((node: any) => ({ ...node, users: [], children: stripTransferUsers(node.children || []) }))

const handleExportGroupType = async () => {
  if (!currentUserGroupCategoryId.value) return
  exporting.value = true
  try {
    const res = await exportUserGroupType(currentUserGroupCategoryId.value)
    const typeName = userGroupCategory.value.find((item: IdName) => item.id === currentUserGroupCategoryId.value)?.name
      || currentUserGroupCategoryId.value
    downloadJsonConfig(`用户组-${typeName}`, {
      type: 'userGroupTree',
      exportTime: new Date().toISOString(),
      data: res.payload
    })
    message.success('导出成功')
  } catch (error: any) {
    message.error('导出失败: ' + (error?.message || '未知错误'))
  } finally {
    exporting.value = false
  }
}

const handleImportFileChange = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  target.value = ''

  let parsed: any
  try {
    parsed = await readJsonFile(file)
  } catch {
    message.error('文件解析失败，请选择用户组导出的JSON文件')
    return
  }
  const data = parsed?.type === 'userGroupTree' ? parsed.data : parsed
  if (!data?.typeId || !data?.typeName || !Array.isArray(data.groups)) {
    message.error('文件格式不正确，请选择用户组导出的JSON文件')
    return
  }
  const userCount = countTransferUsers(data.groups)
  const withUsers = ref(userCount > 0)
  Modal.confirm({
    title: '确认导入',
    content: () => h('div', { style: 'display: flex; flex-direction: column; gap: 8px;' }, [
      h('span', `将导入用户组类型「${data.typeName}」（共 ${countTransferNodes(data.groups)} 个用户组）。若当前环境已存在同 id 类型，将替换其全部用户组并清除原用户与权限绑定。`),
      userCount > 0
        ? h(Checkbox, {
            checked: withUsers.value,
            'onUpdate:checked': (v: boolean) => withUsers.value = v
          }, { default: () => `同时导入关联用户（文件含 ${userCount} 条绑定，按工号匹配当前环境用户）` })
        : h('span', '文件中不含关联用户，仅导入用户组结构。'),
      userCount > 0 && !withUsers.value
        ? h('span', { style: 'color: #faad14;' }, '已取消勾选：只建组树，不绑定任何用户。')
        : null
    ]),
    okText: '确认导入',
    cancelText: '取消',
    onOk: async () => {
      const payload = withUsers.value ? data : { ...data, groups: stripTransferUsers(data.groups) }
      await importUserGroupType(payload)
      await renderUserGroupType()
      if (currentUserGroupCategoryId.value === data.typeId) {
        await renderUserGroupTree()
      }
    }
  })
}

const renderUserGroupTree = () => getUserGroupById(currentUserGroupCategoryId.value).then(res => {
  userGroupTreeData.value = res.payload
  userGroupExpandedKeys.value = collectGroupTreeKeys(res.payload || [])
})

const onDrop = (info: AntTreeNodeDropEvent) => {
  const dragKey = info.dragNode.key
  userGroupTreeData.value = getDroppedData(info, userGroupTreeData)
  const brotherNodes = getBrotherNodes(userGroupTreeData.value, dragKey, 'key')
  const parentNodes = getAllParentNodes(userGroupTreeData.value, dragKey, 'key')
  const pid = parentNodes.length ? parentNodes[0].key : null

  let updateOrderData: any = []
  brotherNodes.forEach((node: any, index: number) => {
    updateOrderData.push({ id: node.key, showOrder: index })
  })

  let changeOrderPromise = updateUserGroupNodeOrder(updateOrderData)
  changeOrderPromise.then(() => updateUserGroupNodePId(String(dragKey), pid)).then(renderUserGroupTree)
}

onMounted(() => {
  renderUserGroupType()
  getCompletePermissionTree(appCode.value).then(res => {
    completePermissionTreeData.value = res.payload
  })
})

// 🔴 应用切换必须页内 watch（M-11）：重载可授予的完整树；已选用户组则同步重载其权限树/勾选
watch(() => route.query.appCode, () => {
  getCompletePermissionTree(appCode.value).then(res => {
    completePermissionTreeData.value = res.payload
  })
  if (hasSelectUserGroup.value && currentUserGroupInfo.value.id) {
    renderGroupPermissionTree()
    renderEditGroupPermissionTree()
  }
})

watch(inputUserGroupCategoryName, _.debounce(renderUserGroupType, QUERY_INTERVAL))

</script>

<style scoped>
.wrapper {
  /* content-body 高度 - 页签条 34px；旧 100vh-96 与顶栏 50px 实际高度失配，
     恒比可用区高十几像素，顶出宿主页面级滚动条 */
  height: calc(100% - 34px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.app-scope-bar {
  display: flex;
  justify-content: flex-end;
  padding: 8px 0 4px;
}

/* 左列：滚动只留在列表体内部，容器不再双向滚动 */
.user-group-category-list-wrapper {
  height: 100%;
  overflow: hidden;
}

.user-group-category-list {
  width: calc(100% - 30px);
  height: 100%;
  margin: 0 15px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 4px 10px 0 rgba(69, 89, 120, 0.5);
}

/* 头部单行：搜索框压缩 + 新增/导入 同排 */
.group-category-header {
  display: flex;
  align-items: center;
  gap: 4px;
}

.group-category-header :deep(.ant-input-search) {
  flex: 1 1 auto;
  min-width: 80px;
}

.user-group-category-list :deep(.ant-list-header) {
  padding: 8px;
}

:deep(.user-group-category-list .ant-spin-nested-loading) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

/* 确保列表内部容器填满高度 */
:deep(.user-group-category-list .ant-spin-container) {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}

/* 中列：树自身滚动，单滚动条 */
.user-group-list-wrapper {
  height: 100%;
  overflow-y: auto;
  padding: 10px;
  box-sizing: border-box;
  border-radius: 10px;
  box-shadow: 0 4px 10px 0 rgba(69, 89, 120, 0.5);
}

/* 右列：容器与 tabs 外壳不滚，滚动下沉到每个 tab 面板（tabpane 自身滚）。
   编辑树 BindTree 自带 .tree-scroll-wrapper 内滚——外壳同滚会并排出现两条 */
.user-name-wrapper {
  height: calc(100% - 10px);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  margin: 10px 0 0 15px;
  border-radius: 8px;
  box-sizing: border-box;
  box-shadow: 0 4px 10px 0 rgba(69, 89, 120, 0.5);
}

.user-name-wrapper :deep(.ant-tabs) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.user-name-wrapper :deep(.ant-tabs-content-holder) {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.user-name-wrapper :deep(.ant-tabs-content) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.user-name-wrapper :deep(.ant-tabs-tabpane) {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
}
</style>
