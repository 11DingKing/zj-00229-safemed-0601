<template>
  <div v-if="incident">
    <div
      class="detail-header"
      style="
        margin-bottom: 16px;
        display: flex;
        justify-content: space-between;
        align-items: center;
      "
    >
      <div style="display: flex; align-items: center; gap: 12px">
        <span style="font-size: 18px; font-weight: 600">{{
          incident.incident_no
        }}</span>
        <span :class="['type-tag', 'type-' + incident.type]">{{
          incident.type_text
        }}</span>
        <span :class="['urgency-tag', 'urgency-' + incident.urgency_level]">{{
          incident.urgency_text
        }}</span>
        <span :class="['status-tag', 'status-' + incident.status]">{{
          incident.status_text
        }}</span>
      </div>
    </div>

    <div class="detail-card">
      <h3 class="detail-section-title">基本信息</h3>
      <div class="info-grid">
        <div class="info-item">
          <span class="label">发生医院：</span>
          <span class="value">{{ incident.hospital }}</span>
        </div>
        <div class="info-item">
          <span class="label">涉事科室：</span>
          <span class="value">{{ incident.department }}</span>
        </div>
        <div class="info-item">
          <span class="label">接报人：</span>
          <span class="value">{{ incident.reporter }}</span>
        </div>
        <div class="info-item">
          <span class="label">接报时间：</span>
          <span class="value">{{ incident.report_time }}</span>
        </div>
      </div>
    </div>

    <div class="detail-card">
      <h3 class="detail-section-title">事件详情</h3>
      <div style="margin-bottom: 12px">
        <div style="color: #6b7280; margin-bottom: 6px">事件经过：</div>
        <div style="color: #1f2937; line-height: 1.6">
          {{ incident.description }}
        </div>
      </div>
      <div v-if="incident.injury_impact">
        <div style="color: #6b7280; margin-bottom: 6px">伤情/影响：</div>
        <div style="color: #1f2937; line-height: 1.6">
          {{ incident.injury_impact }}
        </div>
      </div>
    </div>

    <div v-if="incident.type === 'online'" class="detail-card">
      <div
        style="
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        "
      >
        <h3
          class="detail-section-title"
          style="margin-bottom: 0; border: none; padding: 0"
        >
          相关舆情
        </h3>
        <el-button type="primary" size="small" @click="openOpinionDialog">
          <el-icon><Plus /></el-icon>添加舆情
        </el-button>
      </div>
      <div
        v-if="opinions.length === 0"
        style="color: #9ca3af; text-align: center; padding: 20px"
      >
        暂无舆情信息
      </div>
      <div v-else>
        <div v-for="op in opinions" :key="op.id" class="opinion-card">
          <div class="op-title">{{ op.title }}</div>
          <div class="op-meta">
            <span>平台：{{ op.platform || "-" }}</span>
            <span>扩散量：{{ op.spread_count || 0 }}</span>
            <span>等级：{{ spreadLevelText(op.spread_level) }}</span>
            <span>发现时间：{{ op.found_time || "-" }}</span>
          </div>
          <div style="margin-top: 6px">
            <el-link :href="op.url" target="_blank" type="primary"
              >查看链接</el-link
            >
          </div>
        </div>
      </div>
    </div>

    <div class="detail-card">
      <div
        style="
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        "
      >
        <h3
          class="detail-section-title"
          style="margin-bottom: 0; border: none; padding: 0"
        >
          处置流水
        </h3>
        <el-button
          type="success"
          size="small"
          @click="openDispositionDialog"
          :disabled="incident.status === 'closed'"
        >
          <el-icon><Edit /></el-icon>添加处置记录
        </el-button>
      </div>

      <div
        v-if="logs.length === 0"
        style="color: #9ca3af; text-align: center; padding: 20px"
      >
        暂无处置记录
      </div>
      <div v-else>
        <div v-for="log in logs" :key="log.id" class="timeline-item">
          <div class="timeline-dot"></div>
          <div class="timeline-content">
            <div class="timeline-header">
              <span class="timeline-action">
                <span :class="['status-tag', 'status-' + log.status]">{{
                  log.status_text
                }}</span>
                <span style="margin-left: 8px">{{ log.action }}</span>
              </span>
              <span class="timeline-time">{{ log.created_at }}</span>
            </div>
            <div class="timeline-meta">
              执行部门：{{ log.department }} | 操作人：{{ log.operator }}
            </div>
            <div v-if="log.remark" class="timeline-remark">
              {{ log.remark }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <el-dialog
      v-model="dispositionDialogVisible"
      title="添加处置记录"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form
        :model="dispositionForm"
        label-width="100px"
        :rules="dispositionRules"
        ref="dispositionFormRef"
      >
        <el-form-item label="处置状态" prop="status">
          <el-select
            v-model="dispositionForm.status"
            placeholder="请选择状态"
            style="width: 100%"
            disabled
          >
            <el-option
              v-for="s in availableStatuses"
              :key="s.value"
              :label="s.label"
              :value="s.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="处置动作" prop="action">
          <el-select
            v-model="dispositionForm.action"
            placeholder="请选择处置动作"
            style="width: 100%"
          >
            <el-option
              v-for="a in availableActions"
              :key="a.value"
              :label="a.label"
              :value="a.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="执行部门" prop="department">
          <el-select
            v-model="dispositionForm.department"
            placeholder="请选择或输入"
            style="width: 100%"
            filterable
            allow-create
          >
            <el-option label="医院安保科" value="医院安保科" />
            <el-option label="医院医务科" value="医院医务科" />
            <el-option label="辖区派出所" value="辖区派出所" />
            <el-option label="市卫健局" value="市卫健局" />
            <el-option label="医患纠纷调解中心" value="医患纠纷调解中心" />
          </el-select>
        </el-form-item>
        <el-form-item label="操作人" prop="operator">
          <el-input
            v-model="dispositionForm.operator"
            placeholder="请输入操作人姓名"
          />
        </el-form-item>
        <el-form-item label="备注">
          <el-input
            v-model="dispositionForm.remark"
            type="textarea"
            :rows="3"
            placeholder="请输入处置详情备注"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dispositionDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitDisposition">提交</el-button>
      </template>
    </el-dialog>

    <el-dialog
      v-model="opinionDialogVisible"
      title="添加舆情信息"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form
        :model="opinionForm"
        label-width="100px"
        :rules="opinionRules"
        ref="opinionFormRef"
      >
        <el-form-item label="标题" prop="title">
          <el-input v-model="opinionForm.title" placeholder="请输入舆情标题" />
        </el-form-item>
        <el-form-item label="链接" prop="url">
          <el-input v-model="opinionForm.url" placeholder="请输入舆情链接" />
        </el-form-item>
        <el-form-item label="平台">
          <el-select
            v-model="opinionForm.platform"
            placeholder="请选择平台"
            style="width: 100%"
            filterable
            allow-create
          >
            <el-option label="微博" value="微博" />
            <el-option label="抖音" value="抖音" />
            <el-option label="微信" value="微信" />
            <el-option label="本地论坛" value="本地论坛" />
            <el-option label="今日头条" value="今日头条" />
          </el-select>
        </el-form-item>
        <el-form-item label="扩散量">
          <el-input-number
            v-model="opinionForm.spread_count"
            :min="0"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="扩散等级">
          <el-radio-group v-model="opinionForm.spread_level">
            <el-radio value="low">低</el-radio>
            <el-radio value="medium">中</el-radio>
            <el-radio value="high">高</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="opinionDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitOpinion">提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from "vue";
import { ElMessage } from "element-plus";
import api from "../utils/api";

const props = defineProps({
  id: {
    type: [Number, String],
    required: true,
  },
});

const emit = defineEmits(["refresh", "close"]);

const incident = ref(null);
const logs = ref([]);
const opinions = ref([]);
const dict = ref({ types: [], statuses: [], urgencies: [] });

const dispositionDialogVisible = ref(false);
const dispositionFormRef = ref(null);
const dispositionForm = reactive({
  status: "",
  action: "",
  department: "",
  operator: "",
  remark: "",
});

const dispositionRules = {
  status: [{ required: true, message: "请选择处置状态", trigger: "change" }],
  action: [{ required: true, message: "请输入处置动作", trigger: "blur" }],
  department: [{ required: true, message: "请输入执行部门", trigger: "blur" }],
  operator: [{ required: true, message: "请输入操作人", trigger: "blur" }],
};

const opinionDialogVisible = ref(false);
const opinionFormRef = ref(null);
const opinionForm = reactive({
  title: "",
  url: "",
  platform: "",
  spread_count: 0,
  spread_level: "medium",
});

const opinionRules = {
  title: [{ required: true, message: "请输入舆情标题", trigger: "blur" }],
  url: [{ required: true, message: "请输入舆情链接", trigger: "blur" }],
};

const NEXT_STATUS = {
  reported: "responding",
  responding: "investigating",
  investigating: "closed",
};

const availableStatuses = computed(() => {
  if (!incident.value) return [];
  const nextStatus = NEXT_STATUS[incident.value.status];
  if (!nextStatus) return [];
  return dict.value.statuses.filter((s) => s.value === nextStatus);
});

const STATUS_ACTION_MAP = {
  responding: [
    { label: "联动响应", value: "联动响应" },
    { label: "现场处置", value: "现场处置" },
    { label: "舆情引导", value: "舆情引导" },
  ],
  investigating: [
    { label: "调查", value: "调查" },
    { label: "现场处置", value: "现场处置" },
    { label: "舆情引导", value: "舆情引导" },
  ],
  closed: [{ label: "处理结案", value: "处理结案" }],
};

const availableActions = computed(() => {
  return STATUS_ACTION_MAP[dispositionForm.status] || [];
});

const spreadLevelText = (level) => {
  const map = { low: "低", medium: "中", high: "高" };
  return map[level] || level;
};

const fetchDetail = () => {
  api.getIncident(props.id).then((res) => {
    incident.value = res;
    logs.value = res.logs || [];
    opinions.value = res.opinions || [];
  });
};

const fetchDict = () => {
  api.getDict().then((res) => {
    dict.value = res;
  });
};

const openDispositionDialog = () => {
  if (!incident.value) return;
  const nextStatus = NEXT_STATUS[incident.value.status];
  if (!nextStatus) return;
  dispositionForm.status = nextStatus;
  dispositionForm.action = "";
  dispositionForm.department = "";
  dispositionForm.operator = "";
  dispositionForm.remark = "";
  dispositionDialogVisible.value = true;
};

const submitDisposition = () => {
  dispositionFormRef.value.validate((valid) => {
    if (valid) {
      api
        .addDisposition(props.id, dispositionForm)
        .then((res) => {
          ElMessage.success("处置记录添加成功");
          dispositionDialogVisible.value = false;
          incident.value = res;
          logs.value = res.logs || [];
          emit("refresh");
        })
        .catch(() => {
          ElMessage.error("添加失败，请重试");
        });
    }
  });
};

const openOpinionDialog = () => {
  opinionForm.title = "";
  opinionForm.url = "";
  opinionForm.platform = "";
  opinionForm.spread_count = 0;
  opinionForm.spread_level = "medium";
  opinionDialogVisible.value = true;
};

const submitOpinion = () => {
  opinionFormRef.value.validate((valid) => {
    if (valid) {
      api
        .addOpinion(props.id, opinionForm)
        .then((res) => {
          ElMessage.success("舆情信息添加成功");
          opinionDialogVisible.value = false;
          opinions.value.unshift(res);
        })
        .catch(() => {
          ElMessage.error("添加失败，请重试");
        });
    }
  });
};

watch(
  () => props.id,
  () => {
    if (props.id) {
      fetchDetail();
    }
  },
);

onMounted(() => {
  fetchDict();
  fetchDetail();
});
</script>
