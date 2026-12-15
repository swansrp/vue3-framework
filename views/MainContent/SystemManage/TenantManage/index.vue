<template>
  <div class="tenant-manage-space">
    <div class="toolbar">
      <a-input
        v-model:value="newTenantName"
        class="form-input"
        placeholder="租户名称（必填）"
      />
      <a-input
        v-model:value="newTenantCode"
        class="form-input"
        placeholder="租户编码（选填，建后查重）"
      />
      <a-button
        type="primary"
        @click="handleCreateTenant"
      >
        新增租户
      </a-button>
      <a-button @click="renderTenantList">
        刷新
      </a-button>
      <a-checkbox
        v-model:checked="showDisabled"
        class="tenant-show-disabled"
        @change="renderTenantList"
      >
        显示已停用
      </a-checkbox>
    </div>
    <a-table
      :columns="tenantColumns"
      :data-source="tenantList"
      :loading="listLoading"
      row-key="id"
      size="middle"
      :pagination="{ pageSize: 10, showSizeChanger: true }"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.dataIndex === 'operation'">
          <div class="table-operation-btns">
            <template v-if="record.valid === '1'">
              <a-button
                size="small"
                type="primary"
                @click="openEditDialog(record)"
              >
                编辑
              </a-button>
              <a-button
                size="small"
                @click="openMemberDialog(record)"
              >
                成员
              </a-button>
              <a-button
                size="small"
                @click="openAppGrantDialog(record)"
              >
                应用授权
              </a-button>
              <a-popconfirm
                title="确定停用该租户吗？（软删，停用后不可作为成员归属目标）"
                @confirm="handleDisableTenant(record)"
              >
                <a-button
                  danger
                  size="small"
                >
                  停用
                </a-button>
              </a-popconfirm>
            </template>
            <template v-else>
              <a-tag
                color="red"
                class="tenant-disabled-tag"
              >
                已停用
              </a-tag>
              <a-popconfirm
                title="确定启用该租户吗？（恢复 valid='1'）"
                @confirm="handleEnableTenant(record)"
              >
                <a-button
                  size="small"
                  type="primary"
                >
                  启用
                </a-button>
              </a-popconfirm>
            </template>
          </div>
        </template>
      </template>
    </a-table>

    <dialog-box
      v-model:visible="editDialogVisible"
      :width="480"
      title="编辑租户"
    >
      <a-form
        label-align="right"
        @finish="handleUpdateTenant"
      >
        <a-form-item label="租户名称">
          <a-input v-model:value="editForm.name" />
        </a-form-item>
        <a-form-item label="租户编码">
          <a-input v-model:value="editForm.code" />
        </a-form-item>
        <a-form-item>
          <a-button
            html-type="submit"
            type="primary"
          >
            提交修改
          </a-button>
        </a-form-item>
      </a-form>
    </dialog-box>

    <dialog-box
      v-model:visible="memberDialogVisible"
      :width="900"
      :title="memberDialogTitle"
    >
      <!-- 加成员照 SpaceDirectory/MemberAddModal 家规：输入工号/手机号/姓名精确查人 → 核对回显 → 确认添加；
           查无/歧义=表单内红字（lookupTenantUser showErr=false），已是成员等 add 阶段拒绝=请求层 toast -->
      <p class="member-add-hint">
        输入工号 / 手机号 / 姓名后点「查找」（精确匹配，不做模糊搜索），核对姓名再添加。
      </p>
      <div class="member-add-row">
        <a-input
          v-model:value="newMemberKeyword"
          class="form-input"
          :maxlength="50"
          placeholder="工号 / 手机号 / 姓名（精确匹配）"
          allow-clear
          @press-enter="handleLookupMember"
        />
        <a-button
          :loading="memberLooking"
          :disabled="!newMemberKeyword.trim()"
          @click="handleLookupMember"
        >
          查找
        </a-button>
      </div>
      <p
        v-if="memberLookupError"
        class="member-lookup-error"
      >
        {{ memberLookupError }}
      </p>
      <div
        v-if="memberHit"
        class="member-add-hit"
      >
        <span class="member-add-hit-label">已找到</span>
        <b>{{ memberHit.customerNumber }}</b>
        <span class="member-add-hit-name">{{ memberHit.name }}</span>
        <span>{{ memberHit.phoneNumber }}</span>
      </div>
      <div class="member-add-actions">
        <a-checkbox v-model:checked="newMemberIsAdmin">
          设为租户管理员
        </a-checkbox>
        <a-button
          type="primary"
          :loading="memberAdding"
          :disabled="!memberHit"
          @click="handleAddMember"
        >
          确认添加
        </a-button>
      </div>
      <a-table
        :columns="memberColumns"
        :data-source="memberList"
        :loading="memberLoading"
        row-key="userId"
        size="small"
        :pagination="false"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.dataIndex === 'isAdmin'">
            <a-switch
              :checked="!!record.isAdmin"
              @change="(checked: any) => handleToggleAdmin(record, !!checked)"
            />
          </template>
          <template v-else-if="column.dataIndex === 'operation'">
            <a-popconfirm
              title="确定移除该成员吗？（物理删关系行）"
              @confirm="handleRemoveMember(record)"
            >
              <a-button
                danger
                size="small"
              >
                移除
              </a-button>
            </a-popconfirm>
          </template>
        </template>
      </a-table>
    </dialog-box>

    <!-- 应用授权（方案B 棒3）：勾选=开通/取消=停开，每行可配到期时间（空=长期有效）；
         打开时才拉数据（启用中 app 清单 + 该租户已开通行回显），保存按初始态 diff 出 bind/unbind -->
    <dialog-box
      v-model:visible="appGrantDialogVisible"
      :width="720"
      :title="appGrantDialogTitle"
    >
      <div class="app-grant-hint">
        勾选=为该租户开通应用，取消勾选=取消开通；到期时间留空=长期有效；仅列出启用中的应用
      </div>
      <a-table
        :columns="appGrantColumns"
        :data-source="appGrantRows"
        :loading="appGrantLoading"
        row-key="appCode"
        size="small"
        :pagination="false"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.dataIndex === 'checked'">
            <a-checkbox v-model:checked="record.checked" />
          </template>
          <template v-else-if="column.dataIndex === 'expireAt'">
            <div class="app-grant-expire-cell">
              <a-date-picker
                v-model:value="record.expireAt"
                :disabled="!record.checked"
                allow-clear
                show-time
                format="YYYY-MM-DD HH:mm:ss"
                value-format="YYYY-MM-DD HH:mm:ss"
                placeholder="长期有效"
                style="width: 100%;"
              />
              <!-- 已过期提示（review 棒3 M-3）：勾中但到期时间已过=当前实际不开通（core 谓词 fail-closed），改期保存即复活 -->
              <a-tag
                v-if="record.checked && isAppGrantExpired(record.expireAt)"
                color="red"
                class="app-grant-expired-tag"
              >
                已过期
              </a-tag>
            </div>
          </template>
        </template>
      </a-table>
      <div class="app-grant-actions">
        <a-button
          type="primary"
          :loading="appGrantSaving"
          :disabled="appGrantLoading"
          @click="handleSaveAppGrant"
        >
          保存授权
        </a-button>
      </div>
    </dialog-box>
  </div>
</template>

<script lang="ts" setup>
import { message } from 'ant-design-vue'
import dayjs from 'dayjs'
import { Ref } from 'vue'

import { getSubsystemTable } from '@/framework/apis/admin/subsystem'
import {
  bindTenantApp,
  getTenantAppList,
  unbindTenantApp
} from '@/framework/apis/admin/tenantApp'
import {
  addMyTenantMember,
  createTenant,
  disableTenant,
  enableTenant,
  getMyTenantMembers,
  getTenantList,
  lookupTenantUser,
  removeMyTenantMember,
  setMyTenantMemberAdmin,
  updateTenant
} from '@/framework/apis/admin/tenantManage'
import DialogBox from '@/framework/components/common/dialogBox/DialogBox.vue'

interface TenantRow {
  id: string | number
  name: string
  code?: string
  createAt?: string
  valid?: string
}

interface MemberRow {
  userId: string | number
  customerNumber?: string
  name?: string
  userName?: string
  isAdmin: boolean
}

// 查人命中（后端 TenantUserLookupVO 最小面：id＋工号＋姓名＋手机号），核对后以 userId 确认添加
interface MemberHit {
  userId: string | number
  customerNumber?: string
  name?: string
  phoneNumber?: string
}

// 应用授权弹窗行：checked/expireAt 为编辑态，initial* 为打开时快照（保存按二者 diff）
interface AppGrantRow {
  appCode: string
  appName: string
  checked: boolean
  expireAt: string | null
  initialChecked: boolean
  initialExpireAt: string | null
}

// 两个数据源的行投影（只取本弹窗用到的列）
interface SubsystemRow {
  appCode: string
  name?: string
  status?: string
}

interface TenantAppRow {
  appCode: string
  status?: string
  valid?: string
  expireAt?: string | null
}

const tenantColumns = [
  { dataIndex: 'id', title: 'id', minWidth: 80 },
  { dataIndex: 'name', title: '租户名称', minWidth: 180 },
  { dataIndex: 'code', title: '编码', minWidth: 140 },
  { dataIndex: 'createAt', title: '创建时间', minWidth: 160 },
  { dataIndex: 'operation', title: '操作', minWidth: 300 }
]

const memberColumns = [
  { dataIndex: 'userId', title: '用户id', minWidth: 90 },
  { dataIndex: 'customerNumber', title: '工号', minWidth: 110 },
  { dataIndex: 'name', title: '姓名', minWidth: 120 },
  { dataIndex: 'isAdmin', title: '管理员', minWidth: 90 },
  { dataIndex: 'operation', title: '操作', minWidth: 100 }
]

const appGrantColumns = [
  { dataIndex: 'appCode', title: '应用编码', minWidth: 140 },
  { dataIndex: 'appName', title: '应用名称', minWidth: 160 },
  { dataIndex: 'checked', title: '开通', minWidth: 70 },
  { dataIndex: 'expireAt', title: '到期时间（空=长期有效）', minWidth: 220 }
]

const tenantList: Ref<TenantRow[]> = ref([])
const listLoading: Ref<boolean> = ref(false)
const newTenantName: Ref<string> = ref('')
const newTenantCode: Ref<string> = ref('')

const editDialogVisible: Ref<boolean> = ref(false)
const editForm: Ref<{ id: string | number; name: string; code: string }> = ref({ id: '', name: '', code: '' })

const memberDialogVisible: Ref<boolean> = ref(false)
const memberDialogTitle: Ref<string> = ref('成员管理')
const currentTenantId: Ref<string | number> = ref('')
const memberList: Ref<MemberRow[]> = ref([])
const memberLoading: Ref<boolean> = ref(false)
const newMemberKeyword: Ref<string> = ref('')
const memberHit: Ref<MemberHit | null> = ref(null)
const memberLookupError: Ref<string> = ref('')
const memberLooking: Ref<boolean> = ref(false)
const memberAdding: Ref<boolean> = ref(false)
const newMemberIsAdmin: Ref<boolean> = ref(false)

const appGrantDialogVisible: Ref<boolean> = ref(false)
// 到期时间已过=当前实际不开通（core 谓词 fail-closed）：value-format 定长串，字典序即时间序
const isAppGrantExpired = (expireAt: string | null) =>
  !!expireAt && expireAt < dayjs().format('YYYY-MM-DD HH:mm:ss')
const appGrantDialogTitle: Ref<string> = ref('应用授权')
const appGrantTenantId: Ref<string | number> = ref('')
const appGrantRows: Ref<AppGrantRow[]> = ref([])
const appGrantLoading: Ref<boolean> = ref(false)
const appGrantSaving: Ref<boolean> = ref(false)

// 「显示已停用」开关（enable 对称补齐）：勾上=列表含停用行（行操作=「启用」）
const showDisabled: Ref<boolean> = ref(false)

const renderTenantList = () => {
  listLoading.value = true
  return getTenantList(showDisabled.value)
      .then(res => tenantList.value = res.payload || [])
      .finally(() => listLoading.value = false)
}

const handleCreateTenant = () => {
  if (!newTenantName.value) return message.error('租户名称不能为空')
  createTenant(newTenantName.value, newTenantCode.value).then(() => {
    newTenantName.value = ''
    newTenantCode.value = ''
    renderTenantList()
  })
}

// a-table 插槽 record 是 Record<string, any>, 与行 VO 结构兼容 ⇒ 取参放宽
const openEditDialog = (record: any) => {
  editForm.value = { id: record.id, name: record.name, code: record.code || '' }
  editDialogVisible.value = true
}

const handleUpdateTenant = () => {
  if (!editForm.value.name) return message.error('租户名称不能为空')
  updateTenant(editForm.value.id, editForm.value.name, editForm.value.code)
      .then(() => editDialogVisible.value = false)
      .then(renderTenantList)
}

const handleDisableTenant = (record: any) =>
  disableTenant(record.id).then(renderTenantList)

// 启用（对称 disable；未勾「显示已停用」时操作不可达=行为零变化）
const handleEnableTenant = (record: any) =>
  enableTenant(record.id).then(renderTenantList)

const renderMemberList = () => {
  memberLoading.value = true
  return getMyTenantMembers(currentTenantId.value)
      .then(res => memberList.value = res.payload || [])
      .finally(() => memberLoading.value = false)
}

const openMemberDialog = (record: any) => {
  currentTenantId.value = record.id
  memberDialogTitle.value = `成员管理 - ${record.name}`
  // 每次打开都是干净加成员表单（照 MemberAddModal.resetFields）；顺带切断上一弹窗的迟到查找
  newMemberKeyword.value = ''
  memberHit.value = null
  memberLookupError.value = ''
  memberLooking.value = false
  memberAdding.value = false
  newMemberIsAdmin.value = false
  memberDialogVisible.value = true
  renderMemberList()
}

// 照 MemberAddModal.lookup：点「查找」/回车才发一次查询；响应期间改了输入或切了租户弹窗 ⇒ 迟到响应弃用（then/catch 快照守卫）；
// finally 无条件复位 looking（家规 L118：改完可直接再点查找）
const handleLookupMember = () => {
  const keyword = newMemberKeyword.value.trim()
  if (!keyword || memberLooking.value) return
  const tenantIdSnapshot = currentTenantId.value
  // 关键字快照守卫（review F1，照 MemberAddModal L110/L114/L118）：in-flight 期间改输入 ⇒
  // 迟到响应弃用——不守则「张三」的命中落到已改为「李四」的输入框，确认对象与输入串错位
  const kwSnapshot = keyword
  memberLooking.value = true
  lookupTenantUser(keyword)
      .then(res => {
        if (currentTenantId.value !== tenantIdSnapshot || newMemberKeyword.value.trim() !== kwSnapshot) return
        memberHit.value = res?.payload || null
        memberLookupError.value = memberHit.value ? '' : '查无此人'
      })
      .catch((e: unknown) => {
        // 查无/歧义等人话由后端 ServiceException 带出（showErr=false 不弹全局条），就地红字呈现
        if (currentTenantId.value !== tenantIdSnapshot || newMemberKeyword.value.trim() !== kwSnapshot) return
        memberHit.value = null
        const msg = e instanceof Error ? e.message.replace(/^Error:\s*/, '') : ''
        memberLookupError.value = msg || '查找失败，请重试'
      })
      .finally(() => {
        // 照 MemberAddModal 家规无条件复位：输入框未禁用，in-flight 改输入后必须能直接再点查找
        // （迟到腿的数据面已由 then/catch 快照守卫弃用，这里只管灯）；租户快照条件防旧弹窗腿误熄新弹窗
        if (currentTenantId.value === tenantIdSnapshot) memberLooking.value = false
      })
}

// 改关键字即作废上次命中与红字：确认对象只对「查过的那个串」有效（MemberAddModal 同纪律）
watch(newMemberKeyword, () => {
  memberHit.value = null
  memberLookupError.value = ''
})

const handleAddMember = () => {
  const hit = memberHit.value
  if (!hit || memberAdding.value) return
  memberAdding.value = true
  addMyTenantMember(currentTenantId.value, hit.userId, newMemberIsAdmin.value)
      .then(() => {
        // 成功 toast 由请求层弹（后端 Resp.notice「成员已加入」）；清查找态并刷新清单
        newMemberKeyword.value = ''
        newMemberIsAdmin.value = false
        renderMemberList()
      })
      .catch(() => {
        // 「该用户已是成员」等人话由请求层 toast；弹窗留在原位，命中回显仍在可重试
      })
      .finally(() => memberAdding.value = false)
}

const handleRemoveMember = (record: any) =>
  removeMyTenantMember(currentTenantId.value, record.userId).then(renderMemberList)

const handleToggleAdmin = (record: any, checked: boolean) =>
  setMyTenantMemberAdmin(currentTenantId.value, record.userId, checked).then(renderMemberList)

// ==================== 应用授权（/web/admin/tenant-app/*，弹窗打开时才拉数据） ====================

const loadAppGrant = () => {
  // 租户快照守卫（review 棒3 I-1）：关 A 开 B 时 A 的迟到响应不得覆盖 B 的回显——
  // 不校验则 B 弹窗显示 A 的勾选态、保存把 A 的 diff 提交到 B
  const tenantIdSnapshot = appGrantTenantId.value
  appGrantLoading.value = true
  return Promise.all([
    // 启用中 app 清单（status '1'=启用，照 SubsystemMaintenance 页口径）；domain 不带=走本服务默认域
    getSubsystemTable({ currentPage: 1, pageSize: 500 }, undefined),
    // 已开通行（query 不过滤 valid，软删历史行也在——按 activatedFor 口径取 valid='1' 且 status='ENABLED' 判开通中）
    getTenantAppList(tenantIdSnapshot)
  ]).then(([appsRes, boundRes]) => {
    if (appGrantTenantId.value !== tenantIdSnapshot) return
    const apps = (((appsRes.payload || {}).records || []) as SubsystemRow[]).filter(row => row.status === '1')
    // 🔴 行尾分号必须保留：下一行以 (( 开头，无分号则 ASI 不生效 ⇒ 编译成 (new Map())(...) 把实例当函数调（e2e③ 实锤）
    const boundByCode = new Map<string, TenantAppRow>();
    (((boundRes.payload || {}).records || []) as TenantAppRow[]).forEach(row => {
      if (row.valid === '1' && row.status === 'ENABLED') boundByCode.set(row.appCode, row)
    })
    appGrantRows.value = apps.map(app => {
      const bound = boundByCode.get(app.appCode)
      return {
        appCode: app.appCode,
        appName: app.name || '',
        checked: !!bound,
        expireAt: bound?.expireAt ?? null,
        initialChecked: !!bound,
        initialExpireAt: bound?.expireAt ?? null
      }
    })
    // 迟到腿不熄别人的灯（review 第2轮 M-1）：关 A 开 B 时 A 的 finally 不得清 B 的 loading
  }).finally(() => {
    if (appGrantTenantId.value === tenantIdSnapshot) appGrantLoading.value = false
  })
}

const openAppGrantDialog = (record: any) => {
  appGrantTenantId.value = record.id
  appGrantDialogTitle.value = `应用授权 - ${record.name}`
  appGrantRows.value = []
  appGrantDialogVisible.value = true
  loadAppGrant()
}

const handleSaveAppGrant = async () => {
  const tenantId = appGrantTenantId.value
  const submits: Array<() => Promise<any>> = []
  appGrantRows.value.forEach(row => {
    const expireAt = row.expireAt ?? null
    if (row.checked && (!row.initialChecked || expireAt !== (row.initialExpireAt ?? null))) {
      // 新勾＝开通；已勾但改了到期时间＝重 bind（后端幂等 upsert 会更新 expire_at），成功文案逐条由 request 层弹
      submits.push(() => bindTenantApp(tenantId, row.appCode, expireAt))
    } else if (!row.checked && row.initialChecked) {
      submits.push(() => unbindTenantApp(tenantId, row.appCode))
    }
  })
  if (!submits.length) return message.info('授权无变更')
  appGrantSaving.value = true
  try {
    for (const submit of submits) await submit()
    await loadAppGrant()
  } catch {
    // 半提交态：成功项已生效、失败项 request 层已 toast，弹窗保持打开可重试（bind 幂等，重试无害）——
    // 此处吞掉 rejection 只为消 unhandled 告警（review 棒3 M-2），错误面已由 request 层呈现
  } finally {
    appGrantSaving.value = false
  }
}

onMounted(renderTenantList)
</script>

<style scoped>
.tenant-manage-space {
  padding: 16px;
  /* content-body 高度 - 页签条 34px；旧 100vh-96 与顶栏 50px 实际高度失配，多出约 12px 顶出页面级滚动条 */
  height: calc(100% - 34px);
  overflow-y: auto;
}

.toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.form-input {
  width: 220px;
}

.member-add-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 全部走框架语义令牌（design-tokens.css 全局注入），照 SpaceDirectory/MemberAddModal 同款配色 */
.member-add-hint {
  margin: 0 0 10px;
  color: var(--text-tertiary);
  font-size: 12px;
  line-height: 1.6;
}

.member-lookup-error {
  margin: 6px 0 0;
  color: var(--danger);
  font-size: 12px;
  line-height: 1.6;
}

.member-add-hit {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin-top: 10px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--accent-soft);
  font-size: 13px;
}

.member-add-hit-label {
  flex: none;
  color: var(--text-tertiary);
  font-size: 12px;
}

.member-add-hit-name {
  font-weight: 600;
}

.member-add-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}

.app-grant-hint {
  margin-bottom: 12px;
  color: rgba(0, 0, 0, 0.45);
  font-size: 12px;
}

.app-grant-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.app-grant-expire-cell {
  display: flex;
  align-items: center;
  gap: 4px;
}

.app-grant-expired-tag {
  flex-shrink: 0;
}

.table-operation-btns {
  display: flex;
  gap: 8px;
  align-items: center;
}

.tenant-show-disabled {
  margin-left: 16px;
}

.tenant-disabled-tag {
  margin-right: 0;
}
</style>
