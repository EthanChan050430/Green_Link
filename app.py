import os
import json
import uuid
from io import StringIO

from flask import Flask, send_from_directory, abort, request, jsonify, Response, stream_with_context

import pandas as pd
import requests

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(ROOT, 'data')
USERS_XLSX = os.path.join(DATA_DIR, 'user.xlsx')
USER_FILES_DIR = os.path.join(DATA_DIR, 'user')
PROJECTS_DIR = os.path.join(DATA_DIR, 'project')

# --------------------------------------------------
# 绿链智灵 AI 配置

ZHILING_AI_BASE_URL = os.environ.get('ZHILING_AI_BASE_URL') or 'https://llmapi.paratera.com/v1/chat/completions'  # TODO: 将此地址替换为实际大模型接口地址
ZHILING_AI_API_KEY = os.environ.get('ZHILING_AI_API_KEY') or 'sk-Na65nBxJvtNa1Ncnzp_QsA'  # TODO: 将此密钥替换为实际大模型密钥
ZHILING_AI_MODEL = os.environ.get('ZHILING_AI_MODEL') or 'GLM-4-Flash' # TODO: 将此模型名称替换为实际使用的模型名称
ZHILING_SEARCH_ENDPOINT = 'http://chengyuxuan.top:3100/search'

# --------------------------------------------------

# Serve static assets from the existing assets/ folder
app = Flask(__name__, static_folder=os.path.join(ROOT, 'assets'), static_url_path='/assets')


def ensure_data_paths():
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(USER_FILES_DIR, exist_ok=True)
    os.makedirs(PROJECTS_DIR, exist_ok=True)
    # If user.xlsx doesn't exist, create an empty one with headers
    if not os.path.exists(USERS_XLSX):
        df = pd.DataFrame(columns=['id', 'name', 'email', 'field', 'password', 'user_file_path', 'if_admin'])
        df.to_excel(USERS_XLSX, index=False)


def read_users_table():
    ensure_data_paths()
    try:
        df = pd.read_excel(USERS_XLSX, engine='openpyxl')
        if 'if_admin' not in df.columns:
            df['if_admin'] = 0
        return df
    except Exception:
        return pd.DataFrame(columns=['id', 'name', 'email', 'field', 'password', 'user_file_path', 'if_admin'])


def write_users_table(df):
    ensure_data_paths()
    df.to_excel(USERS_XLSX, index=False)


def _parse_json_field(value, default):
    """Best-effort to coerce a value to list/dict via json."""
    if isinstance(value, (list, dict)):
        return value
    if value is None:
        return default
    try:
        if pd.isna(value):
            return default
    except Exception:
        pass
    if isinstance(value, str):
        cleaned = value.strip()
        if not cleaned:
            return default
        try:
            return json.loads(cleaned)
        except Exception:
            return default
    return default


def load_user_profile(row_dict):
    """Merge tabular user row with the per-user JSON profile."""
    row = dict(row_dict or {})
    ensure_data_paths()

    def _clean(value, default=''):
        if value is None:
            return default
        try:
            if pd.isna(value):
                return default
        except Exception:
            pass
        return value

    user_id = _clean(row.get('id'), '')
    admin_raw = row.get('if_admin', 0)
    try:
        admin_flag = int(admin_raw)
    except Exception:
        admin_flag = 0
    base = {
        'id': user_id,
        'name': _clean(row.get('name'), ''),
        'email': _clean(row.get('email'), ''),
        'field': _clean(row.get('field'), ''),
        'password': _clean(row.get('password'), ''),
        'user_file_path': _clean(row.get('user_file_path'), os.path.join('data', 'user', f"{user_id}.json")),
        'grade': _clean(row.get('grade'), ''),
        'if_admin': admin_flag
    }

    for key in ['bio', 'avatar', 'organization', 'school', 'profileVisibility', 'availability', 'grade']:
        value = row.get(key)
        if value is None:
            continue
        try:
            if pd.isna(value):
                continue
        except Exception:
            pass
        base[key] = value

    base['preferredRoles'] = _parse_json_field(row.get('preferredRoles'), [])
    base['projects'] = _parse_json_field(row.get('projects'), [])
    base['honors'] = _parse_json_field(row.get('honors'), [])

    user_file_rel = base['user_file_path']
    full_user_file = os.path.join(ROOT, user_file_rel)
    if os.path.exists(full_user_file):
        try:
            with open(full_user_file, 'r', encoding='utf-8') as fh:
                profile = json.load(fh)
            if isinstance(profile, dict):
                for key, fallback in [
                    ('name', base['name']),
                    ('email', base['email']),
                    ('field', base['field']),
                    ('bio', base.get('bio', '')),
                    ('avatar', base.get('avatar', '')),
                    ('organization', base.get('organization', '')),
                    ('school', base.get('school', '')),
                    ('profileVisibility', base.get('profileVisibility', '')),
                    ('availability', base.get('availability', ''))
                ]:
                    if key in profile and profile[key] is not None:
                        base[key] = profile[key]
                    elif key not in base:
                        base[key] = fallback

                if 'preferredRoles' in profile:
                    base['preferredRoles'] = profile['preferredRoles']
                if 'projects' in profile:
                    base['projects'] = profile['projects']
                if 'honors' in profile:
                    base['honors'] = profile['honors']
                if 'grade' in profile:
                    base['grade'] = profile['grade']
                if 'if_admin' in profile:
                    try:
                        base['if_admin'] = int(profile['if_admin'])
                    except Exception:
                        pass
        except Exception:
            pass

    if not isinstance(base.get('projects'), list):
        base['projects'] = _parse_json_field(base.get('projects'), [])
    if not isinstance(base.get('honors'), list):
        base['honors'] = _parse_json_field(base.get('honors'), [])
    if base.get('preferredRoles') is None or isinstance(base.get('preferredRoles'), str):
        base['preferredRoles'] = _parse_json_field(base.get('preferredRoles'), [])

    if not base.get('organization') and base.get('school'):
        base['organization'] = base['school']

    return base


@app.route('/')
def index():
    return send_from_directory(ROOT, 'index.html')


@app.route('/assets/<path:filename>')
def assets(filename):
    return send_from_directory(os.path.join(ROOT, 'assets'), filename)


@app.route('/<path:filename>')
def serve_file(filename):
    # Serve files from project root (e.g., login.html, projects.html)
    full_path = os.path.join(ROOT, filename)
    if os.path.isfile(full_path):
        return send_from_directory(ROOT, filename)
    # If not found, return 404 rather than proxying to index (keeps behavior explicit)
    abort(404)


# -----------------------
# API endpoints: register & login
# -----------------------


@app.route('/api/register', methods=['POST'])
def api_register():
    # Accept JSON (AJAX) or form-encoded (classic form POST)
    if request.is_json:
        payload = request.get_json(force=True)
        name = (payload.get('name') or '').strip()
        email = (payload.get('email') or '').strip().lower()
        field = (payload.get('field') or '').strip()
        password = payload.get('password') or ''
        is_form = False
    else:
        name = (request.form.get('name') or '').strip()
        email = (request.form.get('email') or '').strip().lower()
        field = (request.form.get('field') or '').strip()
        password = request.form.get('password') or ''
        is_form = True

    if not name or not email or not field or not password:
        return jsonify({'ok': False, 'error': '请完整填写所有必填项。'}), 400
    if len(password) < 6:
        return jsonify({'ok': False, 'error': '密码至少需要 6 位字符。'}), 400

    df = read_users_table()
    if not df.empty and (df['email'].str.lower() == email).any():
        return jsonify({'ok': False, 'error': '该邮箱已注册。'}), 400

    # create user id
    user_id = f'user-{uuid.uuid4().hex[:8]}'
    user_file_name = f'{user_id}.json'
    user_file_path = os.path.join('data', 'user', user_file_name)

    # write per-user file (initial blank profile)
    full_user_file = os.path.join(ROOT, user_file_path)
    with open(full_user_file, 'w', encoding='utf-8') as f:
        json.dump({
            'id': user_id,
            'name': name,
            'email': email,
            'field': field,
            'bio': '',
            'avatar': '',
            'organization': '',
            'school': '',
            'grade': '',
            'if_admin': 0,
            'projects': [],
            'honors': []
        }, f, ensure_ascii=False, indent=2)

    # append to excel
    row = {
        'id': user_id,
        'name': name,
        'email': email,
        'field': field,
        'password': password,
        'user_file_path': user_file_path,
        'if_admin': 0
    }
    df = pd.concat([df, pd.DataFrame([row])], ignore_index=True)
    write_users_table(df)

    if is_form:
        # redirect browser to login page after form POST and include registered id so frontend can seed localStorage
        from flask import redirect
        return redirect(f'/login.html?registered_id={user_id}')
    return jsonify({'ok': True, 'user': {'id': user_id, 'name': name, 'email': email, 'field': field, 'if_admin': 0}})



@app.route('/api/user/<user_id>', methods=['GET'])
def api_get_user(user_id):
    df = read_users_table()
    if df.empty:
        return jsonify({'ok': False, 'error': 'no users'}), 404
    matched = df[df['id'] == user_id]
    if matched.empty:
        return jsonify({'ok': False, 'error': 'not found'}), 404
    combined = load_user_profile(matched.iloc[0].to_dict())
    cleaned_user = clean_data_for_json(combined)
    return jsonify({'ok': True, 'user': cleaned_user})


@app.route('/api/users', methods=['GET'])
def api_list_users():
    """Return all users from the Excel table as a JSON list."""
    df = read_users_table()
    if df.empty:
        return jsonify({'ok': True, 'users': []})
    users = []
    for _, r in df.iterrows():
        combined = load_user_profile(r.to_dict())
        # normalize NaN-equivalent fields in tabular columns
        cleaned_user = clean_data_for_json(combined)
        users.append(cleaned_user)
    return jsonify({'ok': True, 'users': users})



def sync_user_to_csv_and_json(row: dict, updated_fields=None):
    """Ensure the given user row (dict) is written to user.xlsx, data/user.csv and per-user json."""
    user_id = row.get('id')
    if not user_id:
        return

    updated_fields = set(updated_fields or [])

    if not row.get('organization') and row.get('school'):
        row['organization'] = row['school']

    user_file_path = row.get('user_file_path') or os.path.join('data', 'user', f"{user_id}.json")
    row.setdefault('user_file_path', user_file_path)
    full_user_file = os.path.join(ROOT, user_file_path)
    existing_profile = {}
    if os.path.exists(full_user_file):
        try:
            with open(full_user_file, 'r', encoding='utf-8') as fh:
                loaded = json.load(fh)
                if isinstance(loaded, dict):
                    existing_profile = loaded
        except Exception:
            existing_profile = {}

    if 'grade' not in row or pd.isna(row.get('grade')):
        row['grade'] = existing_profile.get('grade', '')

    df = read_users_table()

    # ensure extended columns exist
    extended_columns = ['bio', 'avatar', 'organization', 'school', 'grade', 'honors', 'projects', 'profileVisibility', 'preferredRoles', 'availability', 'if_admin']
    for col in extended_columns:
        if col not in df.columns:
            df[col] = ''

    # keep honors/projects as proper lists for downstream callers
    honors_list = _parse_json_field(row.get('honors'), [] if 'honors' in updated_fields else None)
    if honors_list is None:
        honors_list = _parse_json_field(existing_profile.get('honors'), [])
    projects_list = _parse_json_field(row.get('projects'), None)
    if projects_list is None:
        projects_list = _parse_json_field(existing_profile.get('projects'), [])
    preferred_roles = _parse_json_field(row.get('preferredRoles'), None)
    if preferred_roles is None:
        preferred_roles = _parse_json_field(existing_profile.get('preferredRoles'), [])

    row['honors'] = honors_list
    row['projects'] = projects_list
    row['preferredRoles'] = preferred_roles

    def _clean_excel_value(value, *, default=''):
        if isinstance(value, (list, dict)):
            return json.dumps(value, ensure_ascii=False)
        if value is None:
            return default
        try:
            if pd.isna(value):
                return default
        except Exception:
            pass
        return value

    excel_row = {}
    for key, value in row.items():
        excel_row[key] = _clean_excel_value(value)

    if df.empty or df[df['id'] == user_id].empty:
        df = pd.concat([df, pd.DataFrame([excel_row])], ignore_index=True)
    else:
        idx = df.index[df['id'] == user_id][0]
        for key, value in excel_row.items():
            df.at[idx, key] = value
    write_users_table(df)

    admin_flag = row.get('if_admin') if row.get('if_admin') is not None else existing_profile.get('if_admin', 0)
    try:
        admin_flag = int(admin_flag)
    except Exception:
        admin_flag = 0

    row['if_admin'] = admin_flag

    profile_payload = {
        'id': user_id,
        'name': row.get('name') or existing_profile.get('name', ''),
        'email': row.get('email') or existing_profile.get('email', ''),
        'field': row.get('field') or existing_profile.get('field', ''),
        'bio': row.get('bio') if row.get('bio') is not None else existing_profile.get('bio', ''),
        'avatar': row.get('avatar') if row.get('avatar') is not None else existing_profile.get('avatar', ''),
        'organization': row.get('organization') if row.get('organization') is not None else existing_profile.get('organization', ''),
        'school': row.get('school') if row.get('school') is not None else existing_profile.get('school', ''),
        'grade': row.get('grade') if row.get('grade') is not None else existing_profile.get('grade', ''),
        'projects': projects_list if projects_list is not None else existing_profile.get('projects', []),
        'honors': honors_list if honors_list is not None else existing_profile.get('honors', []),
        'profileVisibility': row.get('profileVisibility') if row.get('profileVisibility') is not None else existing_profile.get('profileVisibility', ''),
        'preferredRoles': preferred_roles if preferred_roles is not None else existing_profile.get('preferredRoles', []),
        'availability': row.get('availability') if row.get('availability') is not None else existing_profile.get('availability', ''),
        'if_admin': admin_flag
    }

    if not profile_payload.get('organization') and profile_payload.get('school'):
        profile_payload['organization'] = profile_payload['school']

    try:
        with open(full_user_file, 'w', encoding='utf-8') as fh:
            json.dump(profile_payload, fh, ensure_ascii=False, indent=2)
    except Exception:
        pass

    # NOTE: we keep Excel (`user.xlsx`) as the single authoritative user list.
    # Remove any legacy CSV file if present to avoid duplication.
    csv_path = os.path.join(DATA_DIR, 'user.csv')
    try:
        if os.path.exists(csv_path):
            os.remove(csv_path)
    except Exception:
        pass


# -----------------------
# Projects persistence (one CSV per project)
# -----------------------


def project_csv_path(project_id: str) -> str:
    return os.path.join(PROJECTS_DIR, f"{project_id}.csv")


def _resolve_project_owners(data: dict):
    owner_ids = data.get('ownerIds')
    if isinstance(owner_ids, str):
        owner_ids = [owner_ids]
    elif not isinstance(owner_ids, list):
        owner_ids = []

    primary_owner = data.get('ownerId')
    if primary_owner and primary_owner not in owner_ids:
        owner_ids.insert(0, primary_owner)

    owner_ids = [oid for oid in owner_ids if oid]
    if owner_ids and not primary_owner:
        primary_owner = owner_ids[0]

    members = data.get('members')
    if not isinstance(members, list):
        members = []
    normalized_members = []
    seen = set()
    for mid in members:
        if not mid or mid in seen:
            continue
        normalized_members.append(mid)
        seen.add(mid)
    for oid in owner_ids:
        if not oid or oid in seen:
            continue
        normalized_members.append(oid)
        seen.add(oid)

    return owner_ids, primary_owner, normalized_members


def normalize_project_record(project: dict) -> dict:
    normalized = project.copy()
    owner_ids, primary_owner, members = _resolve_project_owners(normalized)
    normalized['ownerIds'] = owner_ids
    if primary_owner:
        normalized['ownerId'] = primary_owner
    elif 'ownerId' in normalized:
        normalized.pop('ownerId', None)
    normalized['members'] = members
    return normalized


def clean_data_for_json(data: dict) -> dict:
    """Clean a dict to ensure no NaN values and proper types for JSON serialization."""
    cleaned = {}
    for key, value in data.items():
        if isinstance(value, (list, dict)):
            # Recursively clean nested structures if needed, though current structure is flat
            cleaned[key] = value
        elif pd.isna(value):
            # Default NaN to empty string, or an appropriate default
            if key in ['tags', 'members', 'ownerIds', 'timeline', 'focusAreas', 'preferredRoles', 'projects', 'honors']:
                cleaned[key] = []
            elif key in ['progress']:
                cleaned[key] = 0
            elif key in ['if_admin']:
                cleaned[key] = 0
            else:
                cleaned[key] = ''
        elif isinstance(value, (int, float)):
            cleaned[key] = value
        else:
            cleaned[key] = str(value) if value is not None else ''
    return cleaned


# -----------------------
# 智灵助手：知识检索与响应生成
# -----------------------


def format_sse_payload(data, event=None):
    message = ''
    if event:
        message += f'event: {event}\n'
    message += f"data: {json.dumps(data, ensure_ascii=False)}\n\n"
    return message


def chunk_text(text, chunk_size=1):
    if not text:
        return
    for start in range(0, len(text), chunk_size):
        yield text[start:start + chunk_size]


def gather_csv_snapshots(max_rows=8, full_content=False):
    snapshots = []
    for directory in [USER_FILES_DIR, PROJECTS_DIR]:
        if not os.path.exists(directory):
            continue
        for filename in sorted(os.listdir(directory)):
            if not filename.lower().endswith('.csv'):
                continue
            path = os.path.join(directory, filename)
            try:
                try:
                    df = pd.read_csv(path, encoding='utf-8-sig')
                except UnicodeDecodeError:
                    df = pd.read_csv(path, encoding='utf-8')
            except Exception as err:
                snapshots.append({
                    'filename': filename,
                    'content': f'读取文件时出错: {err}'
                })
                continue

            if full_content:
                # 读取完整内容
                buffer = StringIO()
                try:
                    df.to_csv(buffer, index=False)
                    content = buffer.getvalue()
                except Exception:
                    content = '无法写入CSV预览'
            else:
                # 只读取前几行预览
                limited = df.fillna('').head(max_rows)
                buffer = StringIO()
                try:
                    limited.to_csv(buffer, index=False)
                except Exception:
                    buffer.write('无法写入CSV预览')
                content = buffer.getvalue()

            snapshots.append({
                'filename': filename,
                'content': content
            })
    return snapshots


def summarize_snapshots(snapshots, max_items=5, full_content=False):
    if not snapshots:
        return ''
    lines = []
    for idx, snapshot in enumerate(snapshots):
        if not full_content and idx >= max_items:
            break
        content = (snapshot.get('content') or '').strip()
        filename = snapshot.get('filename') or '未命名文件'
        if not content:
            lines.append(f'- {filename}: (暂无内容)')
            continue
        text_lines = [line for line in content.splitlines() if line.strip()]
        if not text_lines:
            lines.append(f'- {filename}: (暂无内容)')
            continue

        if full_content:
            # 全局搜索时，提供完整内容
            lines.append(f'文件：{filename}')
            lines.append('内容：')
            lines.append(content)
            lines.append('')  # 空行分隔
        else:
            # 项目焦点时，只提供预览
            preview = ' | '.join(text_lines[:2]) if len(text_lines) >= 2 else text_lines[0]
            if len(preview) > 160:
                preview = f'{preview[:157]}...'
            lines.append(f'- {filename}: {preview}')
    return '\n'.join(lines)


def load_focus_project(project_id):
    if not project_id:
        return None
    project = read_project_csv(project_id)
    if project:
        return project
    try:
        for item in list_all_projects():
            if item.get('id') == project_id:
                return item
    except Exception:
        pass
    return None


def format_member_info(member_id):
    """Format member information for project summary."""
    if not member_id:
        return f"成员ID: {member_id}"

    # Try to load from users table first
    df = read_users_table()
    if not df.empty:
        matched = df[df['id'] == member_id]
        if not matched.empty:
            user_row = matched.iloc[0].to_dict()
            profile = load_user_profile(user_row)
            name = profile.get('name') or '未知姓名'
            email = profile.get('email') or ''
            field = profile.get('field') or ''
            organization = profile.get('organization') or profile.get('school') or ''
            bio = profile.get('bio') or ''

            parts = [f"姓名: {name}"]
            if email:
                parts.append(f"邮箱: {email}")
            if field:
                parts.append(f"专业: {field}")
            if organization:
                parts.append(f"组织: {organization}")
            if bio:
                parts.append(f"简介: {bio}")

            return "；".join(parts)

    # Fallback: try to load directly from JSON file
    user_file = os.path.join(USER_FILES_DIR, f"{member_id}.json")
    if os.path.exists(user_file):
        try:
            with open(user_file, 'r', encoding='utf-8') as fh:
                profile = json.load(fh)
                name = profile.get('name') or '未知姓名'
                email = profile.get('email') or ''
                field = profile.get('field') or ''
                organization = profile.get('organization') or profile.get('school') or ''
                bio = profile.get('bio') or ''

                parts = [f"姓名: {name}"]
                if email:
                    parts.append(f"邮箱: {email}")
                if field:
                    parts.append(f"专业: {field}")
                if organization:
                    parts.append(f"组织: {organization}")
                if bio:
                    parts.append(f"简介: {bio}")

                return "；".join(parts)
        except Exception:
            pass

    return f"成员ID: {member_id}（无法读取详细信息）"


def format_focus_project(project):
    if not project:
        return ''
    summary_parts = [f"项目：{project.get('title', '未命名')} ({project.get('id')})"]
    category = project.get('category')
    if category:
        summary_parts.append(f'方向：{category}')
    organization = project.get('organization')
    if organization:
        summary_parts.append(f'组织：{organization}')
    status = project.get('status')
    if status:
        summary_parts.append(f'状态：{status}')
    members = project.get('members') or []
    if members:
        summary_parts.append(f"成员数：{len(members)}")
        # Add detailed member information
        member_details = []
        for member_id in members:
            member_info = format_member_info(member_id)
            member_details.append(f"- {member_info}")
        if member_details:
            summary_parts.append("成员详情：\n" + "\n".join(member_details))
    summary = '；'.join(summary_parts)
    description = project.get('description') or project.get('summary') or ''
    if description:
        if len(description) > 300:
            description = f'{description[:297]}...'
        summary = f'{summary}\n简介：{description}'
    return summary


def summarize_search_results(payload, max_items=3):
    if not payload or not isinstance(payload, dict):
        return ''
    results = payload.get('results') or payload.get('data') or []
    if isinstance(results, dict) and 'results' in results:
        results = results.get('results')
    if not isinstance(results, list):
        return ''
    lines = []
    for idx, item in enumerate(results):
        if idx >= max_items:
            break
        if isinstance(item, dict):
            title = item.get('title') or item.get('name') or f'结果 {idx + 1}'
            snippet = item.get('snippet') or item.get('content') or ''
            url = item.get('url') or item.get('link') or ''
            if snippet and len(snippet) > 200:
                snippet = f'{snippet[:197]}...'
            line = f'- {title}: {snippet}'.strip()
            if url:
                line = f'{line}\n  链接：{url}'
            lines.append(line)
        else:
            lines.append(f'- {item}')
    return '\n'.join(lines)


def perform_web_search(query):
    if not query:
        return None
    try:
        response = requests.get(
            ZHILING_SEARCH_ENDPOINT,
            params={'q': query, 'format': 'json'},
            timeout=15
        )
        response.raise_for_status()
        return response.json()
    except Exception as err:
        return {'error': str(err)}


def build_system_prompt(focus_project_summary, snapshot_summary, search_summary):
    parts = [
        '你是“绿链智灵”，一名专注于科研项目协作建议的智能助手。',
        '请结合校内用户与项目知识库，为用户提供结构化、可执行的建议。',
        '回答要求：',
        '1. 先明确理解用户目标，再分步骤提出方案。',
        '2. 若存在项目焦点，请围绕该项目给出细化建议。',
        '3. 充分引用知识库中的要点，可使用条列或小标题，避免无依据的臆测。',
        '4. 若需要用户提供更多信息，请在结尾列出澄清问题。',
        '5. 在提到项目成员或用户时，请使用他们的真实姓名（如"程钰轩"）而不是技术ID（如"user-f0b1b84e"）。项目摘要中已包含成员的详细信息，请据此使用恰当的称呼。'
    ]
    if focus_project_summary:
        parts.append(f'项目焦点：\n{focus_project_summary}')
    if snapshot_summary:
        parts.append(f'内部知识库摘录：\n{snapshot_summary}')
    if search_summary:
        parts.append(f'联网检索摘要：\n{search_summary}')
    return '\n\n'.join(parts)


def extract_ai_text(payload):
    if not isinstance(payload, dict):
        return ''
    choices = payload.get('choices')
    if isinstance(choices, list) and choices:
        first = choices[0]
        if isinstance(first, dict):
            message = first.get('message')
            if isinstance(message, dict):
                content = message.get('content')
                if content:
                    return content
            delta = first.get('delta')
            if isinstance(delta, dict) and delta.get('content'):
                return delta.get('content')
    for key in ['content', 'result', 'text', 'output']:
        if key in payload and isinstance(payload[key], str):
            return payload[key]
    return ''


def call_remote_ai(system_prompt, conversation_messages):
    if not ZHILING_AI_BASE_URL or ZHILING_AI_BASE_URL.startswith('https://your-model-endpoint'):
        return None, '未配置有效的模型接口地址'
    if not ZHILING_AI_API_KEY or ZHILING_AI_API_KEY == 'replace-with-your-api-key':
        return None, '未配置有效的模型密钥'
    request_messages = [{'role': 'system', 'content': system_prompt}]
    for message in conversation_messages:
        role = message.get('role') or 'user'
        content = message.get('content')
        if not content:
            continue
        request_messages.append({'role': role, 'content': content})
    payload = {
        'model': ZHILING_AI_MODEL or 'default-model',
        'messages': request_messages,
        'temperature': 0.2
    }
    headers = {'Content-Type': 'application/json'}
    if ZHILING_AI_API_KEY:
        headers['Authorization'] = f'Bearer {ZHILING_AI_API_KEY}'
    try:
        response = requests.post(
            ZHILING_AI_BASE_URL,
            headers=headers,
            json=payload,
            timeout=120
        )
        response.raise_for_status()
        text = extract_ai_text(response.json())
        if text:
            return text, None
        return None, '模型返回内容为空'
    except Exception as err:
        return None, str(err)


def build_fallback_advice(messages, project_summary, snapshot_summary, search_summary, error_message=None):
    user_question = ''
    for message in reversed(messages):
        if message.get('role') == 'user' and message.get('content'):
            user_question = message['content']
            break
    parts = []
    if error_message:
        parts.append(f'提示：模型接口暂不可用，以下为基于项目数据与检索结果生成的建议。错误信息：{error_message}')
    if user_question:
        parts.append(f'你的问题：{user_question}')
    if project_summary:
        parts.append(f'当前聚焦项目：\n{project_summary}')
    if snapshot_summary:
        parts.append(f'知识库洞察：\n{snapshot_summary}')
    if search_summary:
        parts.append(f'联网检索要点：\n{search_summary}')
    parts.append('建议行动步骤：')
    recommended_steps = [
        '1. 将目标拆分为可执行的子任务并明确负责人。',
        '2. 对照知识库中的相似案例，提炼可复用的方法。',
        '3. 若需要更多外部资源，补充关键问题并再次发起联网检索。',
        '4. 梳理待验证的风险点，规划下一次沟通所需的材料。'
    ]
    parts.extend(recommended_steps)
    parts.append('如需更深入的协助，请说明希望重点解答的环节或提供更多项目细节。')
    return '\n\n'.join(parts)


def write_project_csv(project: dict):
    """Write a single project dict to its CSV file. Convert lists/dicts to JSON strings."""
    os.makedirs(PROJECTS_DIR, exist_ok=True)
    p = normalize_project_record(project)
    # normalize complex fields
    for k in ['tags', 'members', 'ownerIds', 'timeline', 'focusAreas']:
        if k in p and isinstance(p[k], (list, dict)):
            p[k] = json.dumps(p[k], ensure_ascii=False)
    df = pd.DataFrame([p])
    df.to_csv(project_csv_path(project['id']), index=False, encoding='utf-8-sig')


def read_project_csv(project_id: str):
    p = project_csv_path(project_id)
    if not os.path.exists(p):
        return None
    try:
        df = pd.read_csv(p, encoding='utf-8-sig')
        if df.empty:
            return None
        row = df.iloc[0].to_dict()
        # try to parse JSON fields back
        for k in ['tags', 'members', 'ownerIds', 'timeline', 'focusAreas']:
            if k in row and isinstance(row[k], str) and row[k].strip():
                try:
                    row[k] = json.loads(row[k])
                except Exception:
                    # leave as string if not JSON
                    pass
        return normalize_project_record(row)
    except Exception:
        return None


def list_all_projects():
    projects = []
    if not os.path.exists(PROJECTS_DIR):
        return projects
    for fn in os.listdir(PROJECTS_DIR):
        if not fn.lower().endswith('.csv'):
            continue
        pid = fn[:-4]
        proj = read_project_csv(pid)
        if proj:
            projects.append(proj)
    return projects


@app.route('/api/projects', methods=['GET'])
def api_list_projects():
    projects = list_all_projects()
    cleaned_projects = [clean_data_for_json(proj) for proj in projects]
    return jsonify({'ok': True, 'projects': cleaned_projects})


@app.route('/api/projects/<project_id>', methods=['GET'])
def api_get_project(project_id):
    proj = read_project_csv(project_id)
    if not proj:
        return jsonify({'ok': False, 'error': 'not found'}), 404
    cleaned_proj = clean_data_for_json(proj)
    return jsonify({'ok': True, 'project': cleaned_proj})


@app.route('/api/projects', methods=['POST'])
def api_create_project():
    if not request.is_json:
        return jsonify({'ok': False, 'error': 'JSON required'}), 400
    payload = request.get_json(force=True)
    # minimal validation
    title = (payload.get('title') or '').strip()
    if not title:
        return jsonify({'ok': False, 'error': 'title required'}), 400
    # create id
    pid = f"proj-{uuid.uuid4().hex[:8]}"
    owner_ids, primary_owner, member_ids = _resolve_project_owners(payload)
    project = {
        'id': pid,
        'title': title,
        'summary': payload.get('summary', ''),
        'description': payload.get('description', ''),
        'category': payload.get('category', ''),
        'tags': payload.get('tags', []),
        'progress': payload.get('progress', 0),
        'cover': payload.get('cover', ''),
        'status': payload.get('status', 'draft'),
        'visibility': payload.get('visibility', 'campus'),
        'organization': payload.get('organization', ''),
        'ownerIds': owner_ids,
        'ownerId': primary_owner,
        'members': member_ids,
        'contact': payload.get('contact', ''),
        'timeline': payload.get('timeline', []),
        'updatedAt': payload.get('updatedAt') or pd.Timestamp.now().strftime('%Y-%m-%d')
    }
    project = normalize_project_record(project)
    write_project_csv(project)
    return jsonify({'ok': True, 'project': project}), 201


@app.route('/api/projects/<project_id>', methods=['PUT'])
def api_update_project(project_id):
    if not request.is_json:
        return jsonify({'ok': False, 'error': 'JSON required'}), 400
    payload = request.get_json(force=True)
    proj = read_project_csv(project_id)
    if not proj:
        return jsonify({'ok': False, 'error': 'not found'}), 404
    # merge updates
    for k, v in payload.items():
        proj[k] = v
    proj['updatedAt'] = pd.Timestamp.now().strftime('%Y-%m-%d')
    proj = normalize_project_record(proj)
    write_project_csv(proj)
    return jsonify({'ok': True, 'project': proj})


@app.route('/api/projects/<project_id>', methods=['DELETE'])
def api_delete_project(project_id):
    p = project_csv_path(project_id)
    if not os.path.exists(p):
        return jsonify({'ok': False, 'error': 'not found'}), 404
    try:
        os.remove(p)
    except Exception:
        pass
    return jsonify({'ok': True})


@app.route('/api/user/<user_id>', methods=['PUT', 'PATCH'])
def api_update_user(user_id):
    # Only accept JSON updates
    if not request.is_json:
        return jsonify({'ok': False, 'error': 'Only JSON updates supported.'}), 400
    payload = request.get_json(force=True)
    df = read_users_table()
    # If df is empty or user not present, create a minimal row and continue
    if df.empty:
        df = pd.DataFrame(columns=['id', 'name', 'email', 'field', 'password', 'user_file_path'])

    matched = df[df['id'] == user_id]
    if matched.empty:
        # attempt to load per-user json to fill defaults
        user_file = os.path.join(USER_FILES_DIR, f"{user_id}.json")
        default = {
            'id': user_id,
            'name': payload.get('name') or '',
            'email': payload.get('email') or '',
            'field': payload.get('field') or '',
            'password': '',
            'user_file_path': os.path.join('data', 'user', f"{user_id}.json")
        }
        if os.path.exists(user_file):
            try:
                with open(user_file, 'r', encoding='utf-8') as fh:
                    js = json.load(fh)
                    default['name'] = default['name'] or js.get('name', '')
                    default['email'] = default['email'] or js.get('email', '')
                    default['field'] = default['field'] or js.get('field', '')
            except Exception:
                pass
        # append to df
        df = pd.concat([df, pd.DataFrame([default])], ignore_index=True)
        # write immediately to persist creation
        write_users_table(df)
        row = default
    else:
        row = matched.iloc[0].to_dict()
    # apply updates (allow selected fields to be modified via API)
    allowed_keys = [
        'name', 'field', 'bio', 'avatar', 'organization', 'school', 'grade',
        'honors', 'projects', 'preferredRoles', 'profileVisibility', 'availability', 'if_admin'
    ]
    for key in allowed_keys:
        if key not in payload:
            continue
        if key == 'if_admin':
            raw_flag = payload.get('if_admin', 0)
            try:
                int_flag = int(raw_flag)
            except Exception:
                if isinstance(raw_flag, str):
                    int_flag = 1 if raw_flag.strip().lower() in {'1', 'true', 'yes', 'on'} else 0
                else:
                    int_flag = 1 if raw_flag else 0
            row['if_admin'] = int_flag
        else:
            row[key] = payload.get(key)
    
    # Sync school and organization
    if 'school' in payload and 'organization' not in payload:
        row['organization'] = payload['school']
    elif 'organization' in payload and 'school' not in payload:
        row['school'] = payload['organization']

    # persist
    sync_user_to_csv_and_json(row, payload.keys())
    combined = load_user_profile(row)
    cleaned_user = clean_data_for_json(combined)
    return jsonify({'ok': True, 'user': cleaned_user})


@app.route('/api/user/<user_id>', methods=['DELETE'])
def api_delete_user(user_id):
    """Delete a user from the Excel table and remove their per-user json file.
    Returns 200 with {'ok': True} on success, 404 if not found.
    """
    df = read_users_table()
    if df.empty or user_id not in df['id'].values:
        return jsonify({'ok': False, 'error': 'not found'}), 404

    # remove row from df
    df = df[df['id'] != user_id]
    write_users_table(df)

    # remove per-user json file
    user_file = os.path.join(USER_FILES_DIR, f"{user_id}.json")
    try:
        if os.path.exists(user_file):
            os.remove(user_file)
    except Exception:
        pass

    # ensure legacy csv removed
    csv_path = os.path.join(DATA_DIR, 'user.csv')
    try:
        if os.path.exists(csv_path):
            os.remove(csv_path)
    except Exception:
        pass

    return jsonify({'ok': True})


@app.route('/api/login', methods=['POST'])
def api_login():
    # Accept JSON or form-encoded
    if request.is_json:
        payload = request.get_json(force=True)
        email = (payload.get('email') or '').strip().lower()
        password = payload.get('password') or ''
        is_form = False
    else:
        email = (request.form.get('email') or '').strip().lower()
        password = request.form.get('password') or ''
        is_form = True

    if not email or not password:
        return jsonify({'ok': False, 'error': '邮箱和密码不能为空。'}), 400

    df = read_users_table()
    if df.empty:
        return jsonify({'ok': False, 'error': '未找到用户。'}), 400

    matched = df[df['email'].str.lower() == email]
    if matched.empty:
        return jsonify({'ok': False, 'error': '邮箱或密码不正确。'}), 400

    row = matched.iloc[0]
    if str(row.get('password') or '') != password:
        return jsonify({'ok': False, 'error': '邮箱或密码不正确。'}), 400

    combined = load_user_profile(row.to_dict())
    cleaned_user = clean_data_for_json(combined)

    if is_form:
        from flask import redirect
        # For simple form POST fallback, redirect to dashboard (frontend may not be logged-in in localStorage)
        return redirect('/dashboard.html')
    return jsonify({'ok': True, 'user': cleaned_user})


@app.route('/api/zhiling/chat', methods=['POST'])
def api_zhiling_chat():
    if not request.is_json:
        return jsonify({'ok': False, 'error': '仅支持 JSON 请求。'}), 400

    payload = request.get_json(force=True) or {}
    messages = payload.get('messages')
    if not isinstance(messages, list) or not messages:
        return jsonify({'ok': False, 'error': '请提供会话消息。'}), 400

    use_search = bool(payload.get('useSearch'))
    focus_project_id = payload.get('focusProjectId') or ''
    search_query = payload.get('searchQuery') or ''

    if use_search and not search_query:
        for message in reversed(messages):
            if message.get('role') == 'user' and message.get('content'):
                search_query = message['content']
                break
    if search_query:
        search_query = str(search_query)[:500]

    # 一次性处理所有数据
    # 如果没有选择项目（全局搜索），读取完整文件内容；否则只读取预览
    is_global_search = not focus_project_id
    snapshots = gather_csv_snapshots(full_content=is_global_search)
    snapshot_summary = summarize_snapshots(snapshots, full_content=is_global_search)
    focus_project = load_focus_project(focus_project_id)
    project_summary = format_focus_project(focus_project)
    search_payload = perform_web_search(search_query) if use_search and search_query else None
    search_summary = summarize_search_results(search_payload) if search_payload else ''

    system_prompt = build_system_prompt(project_summary, snapshot_summary, search_summary)
    ai_text, error_message = call_remote_ai(system_prompt, messages)

    response_data = {
        'ok': True,
        'knowledgeSummary': snapshot_summary,
        'focusProjectId': focus_project_id or None,
        'focusProjectSummary': project_summary,
        'searchSummary': search_summary
    }

    if search_payload and isinstance(search_payload, dict) and search_payload.get('error'):
        response_data['searchError'] = search_payload['error']

    # 如果开启了联网搜索，包含原始搜索结果用于前端显示引用
    if use_search and search_payload and not search_payload.get('error'):
        # 提取前3个搜索结果用于显示引用
        search_results = search_payload.get('results') or search_payload.get('data') or []
        if isinstance(search_results, dict) and 'results' in search_results:
            search_results = search_results.get('results')
        if isinstance(search_results, list):
            response_data['searchResults'] = search_results[:3]  # 只保留前3个结果

    if not ai_text:
        fallback = build_fallback_advice(messages, project_summary, snapshot_summary, search_summary, error_message)
        response_data['content'] = fallback
        response_data['error'] = error_message
    else:
        response_data['content'] = ai_text

    return jsonify(response_data)


if __name__ == '__main__':
    # Development server — for production use a WSGI server like gunicorn or waitress
    ensure_data_paths()
    app.run(host='0.0.0.0', port=5000, debug=True)
