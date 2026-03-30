import { useState, useEffect, useCallback, useRef } from "react";
// ============================================================
// Supabaseクライアントのインポート
// 実際のプロジェクトでは別ファイルからインポートしてください:
//   import { supabase } from './supabaseClient'
//
// 以下はデモ用のモック。実際のsupabaseClientに差し替えてください。
// ============================================================
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "https://your-project.supabase.co";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "your-anon-key";
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ============================================================
// 定数
// ============================================================
const CATEGORIES = {
  bathroom: { label: "バスルーム", icon: "🚿", color: "#5B8FB9" },
  kitchen: { label: "キッチン", icon: "🍳", color: "#E07A5F" },
  fridge: { label: "冷蔵庫", icon: "🧊", color: "#81B29A" },
  daily: { label: "日用品", icon: "🏠", color: "#F2CC8F" },
  other: { label: "その他", icon: "📦", color: "#9A8C98" },
};

const STATUS_MAP = {
  plenty: { label: "十分", color: "#4A7C59", bg: "#E8F5E9" },
  low: { label: "残りわずか", color: "#E07A5F", bg: "#FFF3E0" },
  out: { label: "なし", color: "#C1121F", bg: "#FFEBEE" },
};

const getStatus = (qty, min) => (qty <= 0 ? "out" : qty <= min ? "low" : "plenty");
const daysLeft = (qty, weekly) => (!weekly ? Infinity : Math.floor((qty / weekly) * 7));
const generateInviteCode = () => Math.random().toString(36).substring(2, 8).toUpperCase();

// ============================================================
// Styles (inline objects for portability)
// ============================================================
const S = {
  app: {
    background: "#F2F0EB", minHeight: "100vh", color: "#2D2D2D",
    maxWidth: 480, margin: "0 auto", position: "relative",
    fontFamily: "'Noto Sans JP', 'Zen Kaku Gothic New', sans-serif",
  },
  header: {
    background: "linear-gradient(135deg, #2D4739 0%, #3A5A40 50%, #4A7C59 100%)",
    padding: "28px 24px 20px", color: "white", position: "relative", overflow: "hidden",
  },
  headerCircle1: {
    position: "absolute", top: -30, right: -30, width: 120, height: 120,
    borderRadius: "50%", background: "rgba(255,255,255,0.06)",
  },
  headerCircle2: {
    position: "absolute", bottom: -20, left: -20, width: 80, height: 80,
    borderRadius: "50%", background: "rgba(255,255,255,0.04)",
  },
  card: {
    background: "white", borderRadius: 14, padding: "14px 16px",
    boxShadow: "0 1px 4px rgba(0,0,0,0.04)", border: "1px solid #E8E5E0",
  },
  input: {
    width: "100%", padding: "12px 14px", borderRadius: 10,
    border: "1.5px solid #E0DCD5", fontSize: 14, background: "#FAFAF8",
    fontFamily: "inherit", outline: "none", boxSizing: "border-box",
  },
  btnPrimary: {
    width: "100%", padding: "14px", borderRadius: 12, border: "none",
    background: "linear-gradient(135deg, #3A5A40, #4A7C59)",
    color: "white", fontSize: 15, fontWeight: 700, cursor: "pointer",
    fontFamily: "inherit",
  },
  btnSecondary: {
    width: "100%", padding: "12px", borderRadius: 10, border: "1.5px solid #3A5A40",
    background: "transparent", color: "#3A5A40", fontSize: 14, fontWeight: 600,
    cursor: "pointer", fontFamily: "inherit",
  },
  overlay: {
    position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)",
    display: "flex", alignItems: "flex-end", justifyContent: "center",
    zIndex: 100, backdropFilter: "blur(4px)",
  },
  modal: {
    background: "white", borderRadius: "20px 20px 0 0",
    padding: "24px 20px 40px", width: "100%", maxWidth: 480,
    maxHeight: "85vh", overflowY: "auto",
  },
  modalHandle: {
    width: 36, height: 4, borderRadius: 2, background: "#DDD",
    margin: "0 auto 20px",
  },
};

// ============================================================
// メインアプリ
// ============================================================
export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [household, setHousehold] = useState(null);
  const [members, setMembers] = useState([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Load household after login
  useEffect(() => {
    if (!session) { setHousehold(null); return; }
    loadHousehold();
  }, [session]);

  const loadHousehold = async () => {
    const { data } = await supabase
      .from("household_members")
      .select("household_id, display_name, role, households(id, name, invite_code)")
      .eq("user_id", session.user.id)
      .limit(1)
      .single();
    if (data) {
      setHousehold(data.households);
      // Load members
      const { data: mems } = await supabase
        .from("household_members")
        .select("*")
        .eq("household_id", data.households.id);
      setMembers(mems || []);
    }
  };

  if (loading) return <LoadingScreen />;
  if (!session) return <AuthScreen />;
  if (!household) return <HouseholdSetup session={session} onComplete={loadHousehold} />;
  return <InventoryApp session={session} household={household} members={members} />;
}

// ============================================================
// ローディング画面
// ============================================================
function LoadingScreen() {
  return (
    <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🏡</div>
        <div style={{ fontSize: 14, color: "#888" }} className="pulse">読み込み中...</div>
      </div>
    </div>
  );
}

// ============================================================
// 認証画面（ログイン / サインアップ）
// ============================================================
function AuthScreen() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError("");
    setSubmitting(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { data: { display_name: displayName || "メンバー" } },
        });
        if (error) throw error;
      }
    } catch (e) {
      setError(e.message === "Invalid login credentials"
        ? "メールアドレスまたはパスワードが正しくありません"
        : e.message);
    }
    setSubmitting(false);
  };

  return (
    <div style={S.app}>
      <div style={{ ...S.header, padding: "48px 24px 36px", textAlign: "center" }}>
        <div style={S.headerCircle1} />
        <div style={S.headerCircle2} />
        <div style={{ fontSize: 52, marginBottom: 12, position: "relative" }}>🏡</div>
        <h1 style={{ fontSize: 24, fontWeight: 900, margin: 0, position: "relative" }}>おうち在庫管理</h1>
        <p style={{ fontSize: 12, opacity: 0.7, marginTop: 4, fontWeight: 300, position: "relative" }}>
          Home Inventory Manager
        </p>
      </div>
      <div style={{ padding: 24 }}>
        <div style={{ ...S.card, padding: 24 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20, textAlign: "center" }}>
            {isLogin ? "ログイン" : "新規登録"}
          </h2>
          {!isLogin && (
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#666", display: "block", marginBottom: 4 }}>
                表示名
              </label>
              <input style={S.input} placeholder="例: たろう" value={displayName}
                onChange={(e) => setDisplayName(e.target.value)} />
            </div>
          )}
          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: "#666", display: "block", marginBottom: 4 }}>
              メールアドレス
            </label>
            <input style={S.input} type="email" placeholder="email@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={{ fontSize: 11, fontWeight: 700, color: "#666", display: "block", marginBottom: 4 }}>
              パスワード
            </label>
            <input style={S.input} type="password" placeholder="6文字以上"
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && (
            <div style={{
              padding: "10px 14px", borderRadius: 8, background: "#FFEBEE",
              color: "#C1121F", fontSize: 12, marginBottom: 14,
            }}>{error}</div>
          )}
          <button style={{ ...S.btnPrimary, opacity: submitting ? 0.6 : 1 }}
            onClick={handleSubmit} disabled={submitting}>
            {submitting ? "処理中..." : isLogin ? "ログイン" : "登録する"}
          </button>
          <div style={{ textAlign: "center", marginTop: 16 }}>
            <button onClick={() => { setIsLogin(!isLogin); setError(""); }}
              style={{
                background: "none", border: "none", color: "#3A5A40",
                fontSize: 13, cursor: "pointer", fontFamily: "inherit",
                textDecoration: "underline",
              }}>
              {isLogin ? "アカウントを作成する" : "ログインに戻る"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 世帯セットアップ（作成 or 参加）
// ============================================================
function HouseholdSetup({ session, onComplete }) {
  const [mode, setMode] = useState(null); // 'create' | 'join'
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const displayName = session.user.user_metadata?.display_name || "メンバー";

  const handleCreate = async () => {
    setError(""); setSubmitting(true);
    const inviteCode = generateInviteCode();
    try {
      const { data: h, error: hErr } = await supabase
        .from("households")
        .insert({ name: name || "わが家", invite_code: inviteCode })
        .select().single();
      if (hErr) throw hErr;
      const { error: mErr } = await supabase
        .from("household_members")
        .insert({
          household_id: h.id, user_id: session.user.id,
          display_name: displayName, role: "owner",
        });
      if (mErr) throw mErr;
      // Insert default items
      const defaults = [
        { name: "トイレットペーパー", category: "bathroom", quantity: 6, min_quantity: 3, unit: "ロール", weekly_use: 2, auto_decrement: true },
        { name: "卵", category: "fridge", quantity: 10, min_quantity: 4, unit: "個", weekly_use: 6 },
        { name: "牛乳", category: "fridge", quantity: 2, min_quantity: 1, unit: "本", weekly_use: 2 },
        { name: "食パン", category: "kitchen", quantity: 1, min_quantity: 1, unit: "斤", weekly_use: 2 },
        { name: "米", category: "kitchen", quantity: 3, min_quantity: 2, unit: "kg", weekly_use: 1 },
        { name: "ゴミ袋", category: "daily", quantity: 15, min_quantity: 5, unit: "枚", weekly_use: 3, auto_decrement: true },
      ].map((item) => ({ ...item, household_id: h.id }));
      await supabase.from("items").insert(defaults);
      onComplete();
    } catch (e) {
      setError(e.message);
    }
    setSubmitting(false);
  };

  const handleJoin = async () => {
    setError(""); setSubmitting(true);
    try {
      const { data, error: fErr } = await supabase.rpc("find_household_by_invite_code", { code: code.toUpperCase() });
      if (fErr) throw fErr;
      if (!data || data.length === 0) throw new Error("招待コードが見つかりません");
      const h = data[0];
      const { error: mErr } = await supabase
        .from("household_members")
        .insert({
          household_id: h.id, user_id: session.user.id,
          display_name: displayName, role: "member",
        });
      if (mErr) {
        if (mErr.code === "23505") throw new Error("すでにこの世帯に参加しています");
        throw mErr;
      }
      onComplete();
    } catch (e) {
      setError(e.message);
    }
    setSubmitting(false);
  };

  return (
    <div style={S.app}>
      <div style={{ ...S.header, padding: "40px 24px 30px", textAlign: "center" }}>
        <div style={S.headerCircle1} />
        <div style={S.headerCircle2} />
        <div style={{ fontSize: 44, marginBottom: 8, position: "relative" }}>👨‍👩‍👧‍👦</div>
        <h1 style={{ fontSize: 20, fontWeight: 900, margin: 0, position: "relative" }}>世帯をセットアップ</h1>
        <p style={{ fontSize: 12, opacity: 0.7, marginTop: 4, position: "relative" }}>
          {displayName}さん、ようこそ！
        </p>
      </div>
      <div style={{ padding: 24 }}>
        {!mode ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <button style={S.btnPrimary} onClick={() => setMode("create")}>
              🏠 新しい世帯を作成する
            </button>
            <button style={S.btnSecondary} onClick={() => setMode("join")}>
              🔑 招待コードで参加する
            </button>
          </div>
        ) : mode === "create" ? (
          <div style={{ ...S.card, padding: 24 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>世帯を作成</h3>
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#666", display: "block", marginBottom: 4 }}>
                世帯名（任意）
              </label>
              <input style={S.input} placeholder="例: 田中家" value={name}
                onChange={(e) => setName(e.target.value)} />
            </div>
            <p style={{ fontSize: 11, color: "#888", marginBottom: 16, lineHeight: 1.6 }}>
              作成後、招待コードが発行されます。家族にLINEなどで共有してください。
              よく使う日用品がデフォルトで登録されます。
            </p>
            {error && <ErrMsg msg={error} />}
            <button style={{ ...S.btnPrimary, opacity: submitting ? 0.6 : 1 }}
              onClick={handleCreate} disabled={submitting}>
              {submitting ? "作成中..." : "世帯を作成"}
            </button>
            <BackBtn onClick={() => { setMode(null); setError(""); }} />
          </div>
        ) : (
          <div style={{ ...S.card, padding: 24 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>世帯に参加</h3>
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: "#666", display: "block", marginBottom: 4 }}>
                招待コード（6桁）
              </label>
              <input style={{ ...S.input, fontSize: 24, textAlign: "center", letterSpacing: 8, fontWeight: 700 }}
                placeholder="XXXXXX" maxLength={6} value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())} />
            </div>
            {error && <ErrMsg msg={error} />}
            <button style={{ ...S.btnPrimary, opacity: submitting ? 0.6 : 1 }}
              onClick={handleJoin} disabled={submitting}>
              {submitting ? "参加中..." : "参加する"}
            </button>
            <BackBtn onClick={() => { setMode(null); setError(""); }} />
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================
// メイン在庫管理画面
// ============================================================
function InventoryApp({ session, household, members }) {
  const [items, setItems] = useState([]);
  const [view, setView] = useState("dashboard");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [loadingItems, setLoadingItems] = useState(true);

  // Load items
  const loadItems = useCallback(async () => {
    const { data } = await supabase
      .from("items")
      .select("*")
      .eq("household_id", household.id)
      .order("category", { ascending: true })
      .order("name", { ascending: true });
    setItems(data || []);
    setLoadingItems(false);
  }, [household.id]);

  useEffect(() => { loadItems(); }, [loadItems]);

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel("items-realtime")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "items",
        filter: `household_id=eq.${household.id}`,
      }, (payload) => {
        if (payload.eventType === "INSERT") {
          setItems((prev) => [...prev, payload.new]);
        } else if (payload.eventType === "UPDATE") {
          setItems((prev) => prev.map((i) => (i.id === payload.new.id ? payload.new : i)));
        } else if (payload.eventType === "DELETE") {
          setItems((prev) => prev.filter((i) => i.id !== payload.old.id));
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [household.id]);

  const adjustQuantity = async (id, delta) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    const newQty = Math.max(0, item.quantity + delta);
    // Optimistic update
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, quantity: newQty } : i)));
    await supabase.from("items").update({ quantity: newQty, updated_at: new Date().toISOString() }).eq("id", id);
    await supabase.from("inventory_logs").insert({
      item_id: id, user_id: session.user.id,
      change_amount: delta, reason: "manual",
    });
  };

  const markAsBought = async (id) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    const refill = Math.max(item.min_quantity * 2, 1);
    const newQty = item.quantity + refill;
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, quantity: newQty } : i)));
    await supabase.from("items").update({ quantity: newQty, updated_at: new Date().toISOString() }).eq("id", id);
    await supabase.from("inventory_logs").insert({
      item_id: id, user_id: session.user.id,
      change_amount: refill, reason: "bought",
    });
  };

  const deleteItem = async (id) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    await supabase.from("items").delete().eq("id", id);
  };

  const addItem = async (newItem) => {
    const { error } = await supabase.from("items").insert({
      ...newItem, household_id: household.id,
    });
    if (!error) {
      setShowAddModal(false);
      loadItems();
    }
  };

  const shoppingList = items.filter((i) => getStatus(i.quantity, i.min_quantity) !== "plenty");
  const filteredItems = selectedCategory === "all" ? items : items.filter((i) => i.category === selectedCategory);
  const stats = {
    total: items.length,
    plenty: items.filter((i) => getStatus(i.quantity, i.min_quantity) === "plenty").length,
    low: items.filter((i) => getStatus(i.quantity, i.min_quantity) === "low").length,
    out: items.filter((i) => getStatus(i.quantity, i.min_quantity) === "out").length,
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div style={S.app}>
      {/* Header */}
      <div style={S.header}>
        <div style={S.headerCircle1} />
        <div style={S.headerCircle2} />
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, position: "relative" }}>
          <div style={{
            width: 42, height: 42, borderRadius: 12,
            background: "rgba(255,255,255,0.15)", display: "flex",
            alignItems: "center", justifyContent: "center", fontSize: 22,
          }}>🏡</div>
          <div style={{ flex: 1 }}>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" }}>
              {household.name}
            </h1>
            <p style={{ margin: 0, fontSize: 11, opacity: 0.7, fontWeight: 300 }}>
              {members.length}人のメンバー
            </p>
          </div>
          <button onClick={() => setShowSettings(true)} style={{
            width: 36, height: 36, borderRadius: 10, border: "none",
            background: "rgba(255,255,255,0.15)", color: "white",
            fontSize: 18, cursor: "pointer", display: "flex",
            alignItems: "center", justifyContent: "center",
          }}>⚙</button>
        </div>
        {/* Stats */}
        <div style={{ display: "flex", gap: 8, position: "relative" }}>
          {[
            { label: "全体", value: stats.total, bg: "rgba(255,255,255,0.12)" },
            { label: "十分", value: stats.plenty, bg: "rgba(74,124,89,0.5)" },
            { label: "残少", value: stats.low, bg: "rgba(224,122,95,0.5)" },
            { label: "なし", value: stats.out, bg: "rgba(193,18,31,0.5)" },
          ].map((s) => (
            <div key={s.label} style={{
              flex: 1, padding: "10px 8px", borderRadius: 10,
              background: s.bg, textAlign: "center", backdropFilter: "blur(10px)",
            }}>
              <div style={{ fontSize: 20, fontWeight: 900, lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: 10, opacity: 0.8, marginTop: 3 }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div style={{
        display: "flex", background: "white", borderBottom: "1px solid #E8E5E0",
        position: "sticky", top: 0, zIndex: 10,
      }}>
        {[
          { key: "dashboard", label: "在庫一覧", icon: "📋" },
          { key: "shopping", label: `買い物 (${shoppingList.length})`, icon: "🛒" },
        ].map((tab) => (
          <button key={tab.key} onClick={() => setView(tab.key)} style={{
            flex: 1, padding: "14px 8px", border: "none", cursor: "pointer",
            background: view === tab.key ? "#FAF9F6" : "white",
            borderBottom: view === tab.key ? "3px solid #3A5A40" : "3px solid transparent",
            fontSize: 13, fontWeight: view === tab.key ? 700 : 400,
            color: view === tab.key ? "#2D4739" : "#888",
            fontFamily: "inherit", display: "flex", alignItems: "center",
            justifyContent: "center", gap: 6,
          }}>
            <span>{tab.icon}</span>{tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding: "16px 16px 100px" }}>
        {loadingItems ? (
          <div style={{ textAlign: "center", padding: 40, color: "#AAA" }} className="pulse">
            読み込み中...
          </div>
        ) : view === "dashboard" ? (
          <>
            {/* Category filter */}
            <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 12, WebkitOverflowScrolling: "touch" }}>
              <Chip label="すべて" active={selectedCategory === "all"} onClick={() => setSelectedCategory("all")} />
              {Object.entries(CATEGORIES).map(([key, cat]) => (
                <Chip key={key} label={`${cat.icon} ${cat.label}`}
                  active={selectedCategory === key} onClick={() => setSelectedCategory(key)} />
              ))}
            </div>
            {filteredItems.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px 20px", color: "#AAA" }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>📦</div>
                <div style={{ fontSize: 13 }}>アイテムがありません</div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {filteredItems.map((item) => (
                  <ItemCard key={item.id} item={item}
                    onAdjust={adjustQuantity} onDelete={deleteItem} />
                ))}
              </div>
            )}
          </>
        ) : (
          <ShoppingListView items={shoppingList} onBought={markAsBought} />
        )}
      </div>

      {/* FAB */}
      <button onClick={() => setShowAddModal(true)} style={{
        position: "fixed", bottom: 24, right: "calc(50% - 210px)",
        width: 56, height: 56, borderRadius: 16,
        background: "linear-gradient(135deg, #3A5A40, #4A7C59)",
        color: "white", border: "none", fontSize: 28, cursor: "pointer",
        boxShadow: "0 4px 16px rgba(58,90,64,0.4)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontFamily: "inherit", zIndex: 20,
      }}>+</button>

      {/* Add modal */}
      {showAddModal && (
        <AddItemModal onAdd={addItem} onClose={() => setShowAddModal(false)} />
      )}

      {/* Settings modal */}
      {showSettings && (
        <SettingsModal household={household} members={members}
          onLogout={handleLogout} onClose={() => setShowSettings(false)} />
      )}
    </div>
  );
}

// ============================================================
// アイテムカード
// ============================================================
function ItemCard({ item, onAdjust, onDelete }) {
  const [showDelete, setShowDelete] = useState(false);
  const status = getStatus(item.quantity, item.min_quantity);
  const days = daysLeft(item.quantity, item.weekly_use);
  const cat = CATEGORIES[item.category] || CATEGORIES.other;
  const st = STATUS_MAP[status];

  return (
    <div style={{
      ...S.card,
      border: `1px solid ${status === "out" ? "#FFCDD2" : status === "low" ? "#FFE0B2" : "#E8E5E0"}`,
    }}
      onContextMenu={(e) => { e.preventDefault(); setShowDelete(!showDelete); }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 12, background: st.bg,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 18, flexShrink: 0,
        }}>{cat.icon}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 2 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>{item.name}</span>
            <span style={{
              fontSize: 9, padding: "2px 6px", borderRadius: 6,
              background: st.bg, color: st.color, fontWeight: 700,
            }}>{st.label}</span>
          </div>
          <div style={{ fontSize: 11, color: "#888", display: "flex", gap: 8, flexWrap: "wrap" }}>
            <span>{item.quantity} {item.unit}</span>
            <span>·</span>
            <span>最低 {item.min_quantity}{item.unit}</span>
            {days !== Infinity && days < 30 && (
              <>
                <span>·</span>
                <span style={{ color: days < 7 ? "#C1121F" : "#E07A5F" }}>約{days}日分</span>
              </>
            )}
          </div>
          <div style={{
            marginTop: 6, height: 4, borderRadius: 2, background: "#F0EDE8", overflow: "hidden",
          }}>
            <div style={{
              height: "100%", borderRadius: 2,
              width: `${Math.min(100, (item.quantity / (item.min_quantity * 3)) * 100)}%`,
              background: st.color, transition: "width 0.3s ease",
            }} />
          </div>
        </div>
        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
          <QBtn label="−" onClick={() => onAdjust(item.id, -1)} color="#E07A5F" />
          <QBtn label="+" onClick={() => onAdjust(item.id, 1)} color="#4A7C59" />
        </div>
      </div>
      {item.auto_decrement && (
        <div style={{
          marginTop: 8, padding: "4px 10px", borderRadius: 6,
          background: "#F5F3EF", fontSize: 10, color: "#888",
        }}>⚡ 自動減算: 週{item.weekly_use}{item.unit}</div>
      )}
      {showDelete && (
        <div style={{ marginTop: 8, display: "flex", justifyContent: "flex-end" }}>
          <button onClick={() => onDelete(item.id)} style={{
            padding: "6px 14px", borderRadius: 8, border: "none",
            background: "#FFEBEE", color: "#C1121F", fontSize: 11,
            fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
          }}>🗑 削除する</button>
        </div>
      )}
    </div>
  );
}

// ============================================================
// 買い物リスト
// ============================================================
function ShoppingListView({ items, onBought }) {
  if (items.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "60px 20px", color: "#AAA" }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>✨</div>
        <div style={{ fontSize: 16, fontWeight: 700, color: "#666", marginBottom: 4 }}>
          買い物リストは空です
        </div>
        <div style={{ fontSize: 12 }}>在庫は十分です！</div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{
        padding: "12px 16px", borderRadius: 12,
        background: "linear-gradient(135deg, #FFF8E1, #FFF3E0)",
        border: "1px solid #FFE0B2", fontSize: 12, color: "#E07A5F",
        display: "flex", alignItems: "center", gap: 8,
      }}>
        <span style={{ fontSize: 18 }}>💡</span>
        <span>「購入済」を押すと在庫に自動反映されます</span>
      </div>
      {items.map((item) => {
        const status = getStatus(item.quantity, item.min_quantity);
        const cat = CATEGORIES[item.category] || CATEGORIES.other;
        const suggest = Math.max(item.min_quantity * 2 - item.quantity, 1);
        return (
          <div key={item.id} style={{
            ...S.card,
            border: `1px solid ${status === "out" ? "#FFCDD2" : "#FFE0B2"}`,
            display: "flex", alignItems: "center", gap: 12,
          }}>
            <div style={{
              width: 40, height: 40, borderRadius: 10,
              background: STATUS_MAP[status].bg, display: "flex",
              alignItems: "center", justifyContent: "center", fontSize: 18,
            }}>{cat.icon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{item.name}</div>
              <div style={{ fontSize: 11, color: "#888", marginTop: 2 }}>
                残り {item.quantity}{item.unit} → 推奨: {suggest}{item.unit}
              </div>
            </div>
            <button onClick={() => onBought(item.id)} style={{
              padding: "8px 14px", borderRadius: 10, border: "none",
              background: "#3A5A40", color: "white", fontSize: 12,
              fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
            }}>購入済 ✓</button>
          </div>
        );
      })}
      {/* Copyable memo */}
      <div style={{
        marginTop: 8, padding: 16, borderRadius: 12,
        background: "white", border: "1px dashed #CCC",
      }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>📝 買い物メモ（コピー用）</div>
        <div style={{ fontSize: 12, color: "#666", lineHeight: 1.8 }}>
          {items.map((item) => {
            const suggest = Math.max(item.min_quantity * 2 - item.quantity, 1);
            return <div key={item.id}>□ {item.name} × {suggest}{item.unit}</div>;
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// アイテム追加モーダル
// ============================================================
function AddItemModal({ onAdd, onClose }) {
  const [form, setForm] = useState({
    name: "", category: "kitchen", quantity: 1,
    min_quantity: 1, unit: "個", weekly_use: 0, auto_decrement: false,
  });
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <div style={S.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={S.modal} className="slide-up">
        <div style={S.modalHandle} />
        <h3 style={{ margin: "0 0 20px", fontSize: 18, fontWeight: 900 }}>新しいアイテムを追加</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <Field label="アイテム名">
            <input style={S.input} placeholder="例: キッチンペーパー"
              value={form.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="カテゴリ">
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {Object.entries(CATEGORIES).map(([key, cat]) => (
                <button key={key} onClick={() => set("category", key)} style={{
                  padding: "6px 12px", borderRadius: 8,
                  border: `2px solid ${form.category === key ? cat.color : "#E8E5E0"}`,
                  background: form.category === key ? `${cat.color}15` : "white",
                  fontSize: 12, cursor: "pointer", fontFamily: "inherit",
                  fontWeight: form.category === key ? 700 : 400,
                }}>{cat.icon} {cat.label}</button>
              ))}
            </div>
          </Field>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            <Field label="現在の数量">
              <input style={S.input} type="number" value={form.quantity}
                onChange={(e) => set("quantity", Number(e.target.value))} />
            </Field>
            <Field label="最低在庫数">
              <input style={S.input} type="number" value={form.min_quantity}
                onChange={(e) => set("min_quantity", Number(e.target.value))} />
            </Field>
            <Field label="単位">
              <input style={S.input} value={form.unit}
                onChange={(e) => set("unit", e.target.value)} placeholder="個" />
            </Field>
          </div>
          <Field label="週間使用量">
            <input style={S.input} type="number" value={form.weekly_use}
              onChange={(e) => set("weekly_use", Number(e.target.value))} />
          </Field>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#666", cursor: "pointer" }}>
            <input type="checkbox" checked={form.auto_decrement}
              onChange={(e) => set("auto_decrement", e.target.checked)}
              style={{ width: 18, height: 18, accentColor: "#3A5A40" }} />
            ⚡ 自動減算を有効にする
          </label>
          <button style={{ ...S.btnPrimary, marginTop: 4, opacity: !form.name.trim() ? 0.5 : 1 }}
            onClick={() => form.name.trim() && onAdd(form)} disabled={!form.name.trim()}>
            追加する
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 設定モーダル
// ============================================================
function SettingsModal({ household, members, onLogout, onClose }) {
  const [copied, setCopied] = useState(false);

  const copyCode = () => {
    navigator.clipboard.writeText(household.invite_code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div style={S.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={S.modal} className="slide-up">
        <div style={S.modalHandle} />
        <h3 style={{ margin: "0 0 20px", fontSize: 18, fontWeight: 900 }}>⚙ 設定</h3>

        {/* Invite code */}
        <div style={{ ...S.card, padding: 16, marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#666", marginBottom: 8 }}>
            招待コード（家族に共有してください）
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              flex: 1, padding: "12px 16px", borderRadius: 10,
              background: "#F5F3EF", fontSize: 24, fontWeight: 900,
              letterSpacing: 6, textAlign: "center", fontFamily: "monospace",
            }}>{household.invite_code}</div>
            <button onClick={copyCode} style={{
              padding: "12px 16px", borderRadius: 10, border: "none",
              background: copied ? "#E8F5E9" : "#3A5A40",
              color: copied ? "#4A7C59" : "white",
              fontSize: 12, fontWeight: 700, cursor: "pointer",
              fontFamily: "inherit", whiteSpace: "nowrap",
            }}>{copied ? "コピー済!" : "コピー"}</button>
          </div>
        </div>

        {/* Members */}
        <div style={{ ...S.card, padding: 16, marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#666", marginBottom: 10 }}>
            メンバー（{members.length}人）
          </div>
          {members.map((m) => (
            <div key={m.id} style={{
              display: "flex", alignItems: "center", gap: 10, padding: "8px 0",
              borderBottom: "1px solid #F0EDE8",
            }}>
              <div style={{
                width: 32, height: 32, borderRadius: 8,
                background: "#E8F5E9", display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: 14,
              }}>👤</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{m.display_name}</div>
              </div>
              {m.role === "owner" && (
                <span style={{
                  fontSize: 9, padding: "2px 8px", borderRadius: 6,
                  background: "#FFF3E0", color: "#E07A5F", fontWeight: 700,
                }}>オーナー</span>
              )}
            </div>
          ))}
        </div>

        {/* Logout */}
        <button onClick={onLogout} style={{
          ...S.btnSecondary, color: "#C1121F", borderColor: "#C1121F",
        }}>ログアウト</button>
      </div>
    </div>
  );
}

// ============================================================
// 共通コンポーネント
// ============================================================
function Chip({ label, active, onClick }) {
  return (
    <button onClick={onClick} style={{
      padding: "6px 14px", borderRadius: 20,
      border: `1.5px solid ${active ? "#3A5A40" : "#DDD"}`,
      background: active ? "#3A5A40" : "white",
      color: active ? "white" : "#666",
      fontSize: 12, fontWeight: active ? 700 : 400,
      cursor: "pointer", whiteSpace: "nowrap", fontFamily: "inherit",
    }}>{label}</button>
  );
}

function QBtn({ label, onClick, color }) {
  return (
    <button onClick={onClick} style={{
      width: 32, height: 32, borderRadius: 8,
      border: `1.5px solid ${color}30`, background: `${color}10`,
      color, fontSize: 18, fontWeight: 700, cursor: "pointer",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "inherit", lineHeight: 1,
    }}>{label}</button>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label style={{ fontSize: 11, fontWeight: 700, color: "#666", display: "block", marginBottom: 4 }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function ErrMsg({ msg }) {
  return (
    <div style={{
      padding: "10px 14px", borderRadius: 8, background: "#FFEBEE",
      color: "#C1121F", fontSize: 12, marginBottom: 14,
    }}>{msg}</div>
  );
}

function BackBtn({ onClick }) {
  return (
    <button onClick={onClick} style={{
      width: "100%", padding: 12, border: "none", background: "transparent",
      color: "#888", fontSize: 13, cursor: "pointer", fontFamily: "inherit",
      marginTop: 12,
    }}>← 戻る</button>
  );
}
