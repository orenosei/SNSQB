import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { Check, Coins, Expand, Frame, Image, MessageCircle, ShoppingBag, Wallet } from "lucide-react";
import { Avatar, imageUrl } from "../../components/Avatar";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { ErrorNotice } from "../../components/Feedback";
import { SelectMenu } from "../../components/ui/SelectMenu";
import { TabBar } from "../../components/ui/TabBar";
import { Modal } from "../../components/Modal";
import { useProfile } from "../profile/api";
import { api, type ApiEnvelope, errorMessage, unwrap } from "../../lib/api";
import { formatTime, validId } from "../../lib/cursor";
import type { CursorPaginationDto } from "../social/types";
import { useRewardBalance, useRewardsPages } from "./api";
import { RewardResults } from "./RewardResults";

type CosmeticType = "AVATAR_FRAME" | "CHAT_BUBBLE";
type Item = {
  cosmetic_id: number;
  name?: string;
  description?: string;
  asset_url?: string;
  type?: CosmeticType;
  rarity?: string;
  price?: number;
  owned?: boolean;
  available_until?: string;
};
type ShopPage = {
  items?: Item[];
  user_points?: number;
  pagination?: CursorPaginationDto;
};
type InventoryPage = {
  inventory?: Item[];
  summary?: { total_unlocked?: number; collection_completion_percent?: number };
  currently_equipped?: Record<
    string,
    { cosmetic_id?: number; name?: string } | null
  >;
  pagination?: CursorPaginationDto;
};

const typeNames: Record<CosmeticType, string> = {
  AVATAR_FRAME: "Khung ảnh đại diện",
  CHAT_BUBBLE: "Bong bóng chat",
};
const rarities: Record<string, string> = {
  COMMON: "Phổ thông",
  RARE: "Hiếm",
  EPIC: "Sử thi",
  LEGENDARY: "Huyền thoại",
};

function CosmeticCatalog({ inventory }: { inventory: boolean }) {
  const [type, setType] = useState("");
  const [sort, setSort] = useState("");
  const [preview, setPreview] = useState<Item>();
  const profile = useProfile().data;
  const balance = useRewardBalance(inventory);
  const [buying, setBuying] = useState<Item>();
  const [unequipping, setUnequipping] = useState<Item>();
  const client = useQueryClient();
  const shopPath = "/cosmetics/shop";
  const inventoryPath = "/cosmetics/my-inventory";
  const query = useRewardsPages<ShopPage & InventoryPage>(
    inventory ? inventoryPath : shopPath,
    { type: type || undefined, sort_by: inventory ? undefined : sort || undefined },
  );
  const pages = query.data?.pages || [];
  const first = pages[0];
  const points = inventory ? balance.data?.user_points : first?.user_points;
  const items = pages.flatMap(
    (page) => (inventory ? page.inventory : page.items) || [],
  );
  const refresh = () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["rewards", shopPath] }),
      client.invalidateQueries({ queryKey: ["rewards", inventoryPath] }),
      client.invalidateQueries({ queryKey: ["profile"] }),
      client.invalidateQueries({ queryKey: ["people", "profile"] }),
    ]);
  const change = useMutation({
    mutationFn: async ({
      action,
      id,
    }: {
      action: "buy" | "equip" | "unequip";
      id: number;
    }) =>
      unwrap(
        action === "buy"
          ? await api.post<ApiEnvelope<unknown>>(`/cosmetics/${id}/buy`)
          : await api.put<ApiEnvelope<unknown>>(`/cosmetics/${action}`, {
              cosmetic_id: id,
            }),
      ),
    onSuccess: async () => {
      setBuying(undefined);
      setUnequipping(undefined);
      await refresh();
    },
    onError: () => {
      void refresh();
    },
  });
  return (
    <>
      <div className="reward-toolbar">
        <SelectMenu
          variant="compact"
          ariaLabel="Loại vật phẩm"
          value={type}
          disabled={change.isPending}
          onChange={setType}
          options={[
            { value: "", label: "Mọi loại vật phẩm" },
            ...Object.entries(typeNames).map(([key, name]) => ({
              value: key,
              label: name,
            })),
          ]}
        />
        {!inventory && <SelectMenu variant="compact" ariaLabel="Sắp xếp vật phẩm" value={sort}
          onChange={setSort} disabled={change.isPending}
          options={[
            { value: "", label: "Mới nhất" }, { value: "PRICE_ASC", label: "Giá thấp đến cao" },
            { value: "PRICE_DESC", label: "Giá cao đến thấp" }, { value: "RARITY", label: "Độ hiếm" },
          ]} />}
        {points != null && <span className="reward-balance">
          <span className="reward-wallet-icon"><Wallet size={25} aria-hidden="true" /></span>
          <span><small>Số dư</small><strong>{points} <span>xu SQB</span></strong></span>
        </span>}
      </div>
      {inventory && first && (
        <div className="surface reward-equipped">
          {first.summary?.total_unlocked != null && <strong>{first.summary.total_unlocked} vật phẩm</strong>}
          {first.summary?.collection_completion_percent != null && <span>Đã sưu tập {first.summary.collection_completion_percent}%</span>}
          {Object.entries(typeNames).map(([slot, label]) => (
            <span key={slot}>{label} · {first.currently_equipped?.[slot]?.name || "Mặc định"}</span>
          ))}
        </div>
      )}
      {change.isSuccess && (
        <p role="status">
          {change.variables?.action === "buy"
            ? "Đã mua vật phẩm."
            : change.variables?.action === "equip"
              ? "Đã trang bị vật phẩm."
              : "Đã tháo vật phẩm."}
        </p>
      )}
      {change.isError && !buying && !unequipping && (
        <ErrorNotice message={errorMessage(change.error)} />
      )}
      <div className="reward-shop-results">
        <RewardResults
          query={query}
          empty={
            inventory
              ? "Kho chưa có vật phẩm phù hợp"
              : "Chưa có vật phẩm phù hợp"
          }
        >
          {query.isSuccess && !items.length ? (
            <div className="reward-shop-empty">
              <span className="reward-icon"><ShoppingBag size={35} aria-hidden="true" /></span>
              <h2>{inventory ? "Tủ đồ chưa có vật phẩm phù hợp" : "Chưa có vật phẩm phù hợp"}</h2>
            </div>
          ) : !!items.length && (
            <div className="rewards-grid reward-shop-grid">
              {items.map((item) => {
                const image = imageUrl(item.asset_url);
                const equipped =
                  item.type != null &&
                  first?.currently_equipped?.[item.type]?.cosmetic_id ===
                    item.cosmetic_id;
                const expires = item.available_until
                  ? Date.parse(item.available_until)
                  : NaN;
                const expired = expires <= Date.now();
                const insufficientBalance = first?.user_points != null && item.price != null && first.user_points < item.price;
                const canBuy =
                  validId(item.cosmetic_id) &&
                  item.price != null &&
                  !item.owned &&
                  !expired &&
                  !insufficientBalance;
                return (
                  <article
                    className="surface cosmetic-card"
                    key={item.cosmetic_id}
                    data-rarity={item.rarity}
                    data-type={item.type}
                  >
                    <button type="button" className="cosmetic-preview" aria-label={`Xem trước ${item.name || "vật phẩm"}`} onClick={() => setPreview(item)}>
                      {(item.rarity || equipped || item.owned) && <span className="cosmetic-badges">
                        {item.rarity && <span>{rarities[item.rarity] || item.rarity}</span>}
                        {(equipped || (!inventory && item.owned)) && <span className="cosmetic-owned">
                          <Check size={13} aria-hidden="true" /> {equipped ? "Đang trang bị" : "Đã sở hữu"}
                        </span>}
                      </span>}
                      {image && item.type === "AVATAR_FRAME" ? (
                        <Avatar name={profile?.full_name} url={profile?.avatar_url} frame={image} large />
                      ) : image ? (
                        <img
                          src={image}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        item.type === "AVATAR_FRAME" ? <Frame size={48} aria-hidden="true" />
                          : item.type === "CHAT_BUBBLE" ? <MessageCircle size={48} aria-hidden="true" />
                            : <Image size={42} aria-hidden="true" />
                      )}
                      <span className="cosmetic-expand"><Expand size={17} aria-hidden="true" /></span>
                    </button>
                    <div className="cosmetic-content">
                      <h2>{item.name || "Vật phẩm"}</h2>
                      {item.type && <p className="muted">{typeNames[item.type]}</p>}
                      {item.description && <p>{item.description}</p>}
                      {item.available_until && (
                        <p>
                          {inventory ? "Hạn sở hữu" : "Mở bán đến"} ·{" "}
                          {formatTime(item.available_until)}
                        </p>
                      )}
                      <div className="cosmetic-actions">
                      {!inventory && item.price != null && <strong className="reward-item-price"><Coins size={16} aria-hidden="true" /> {item.price} xu</strong>}
                      {inventory ? (
                        <button
                          className="button button-secondary"
                          disabled={
                            change.isPending ||
                            !validId(item.cosmetic_id) ||
                            !item.type ||
                            (expired && !equipped)
                          }
                          onClick={() => {
                            if (equipped) {
                              change.reset();
                              setUnequipping(item);
                            } else change.mutate({ action: "equip", id: item.cosmetic_id });
                          }}
                        >
                          {equipped ? "Tháo vật phẩm" : "Trang bị"}
                        </button>
                      ) : (
                        <button
                          className="button button-primary"
                          disabled={!canBuy || change.isPending}
                          onClick={() => {
                            change.reset();
                            setBuying(item);
                          }}
                        >
                          {item.owned
                            ? "Đã sở hữu"
                            : expired
                              ? "Đã hết hạn"
                              : item.price == null
                                ? "Chưa có giá"
                                : insufficientBalance ? "Không đủ xu" : "Mua"}
                        </button>
                      )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </RewardResults>
      </div>
      {preview && (
        <Modal title={preview.name || "Xem trước vật phẩm"} className="reward-preview-modal" onClose={() => setPreview(undefined)}>
          <div className="reward-preview-dialog">
            {preview.type === "AVATAR_FRAME" ? (
              <Avatar name={profile?.full_name} url={profile?.avatar_url} frame={preview.asset_url} large />
            ) : imageUrl(preview.asset_url) ? (
              <img src={imageUrl(preview.asset_url)} alt={preview.name || "Vật phẩm"} />
            ) : <Image size={32} aria-hidden="true" />}
          </div>
          {preview.description && <p>{preview.description}</p>}
        </Modal>
      )}
      {buying && (
        <ConfirmDialog
          title="Mua vật phẩm"
          description={`Dùng ${buying.price} xu để mua ${buying.name || "vật phẩm này"}.`}
          confirmLabel="Xác nhận mua"
          tone="warning"
          pending={change.isPending}
          error={change.isError ? errorMessage(change.error) : undefined}
          onConfirm={() =>
            change.mutate({ action: "buy", id: buying.cosmetic_id })
          }
          onClose={() => {
            change.reset();
            setBuying(undefined);
          }}
        />
      )}
      {unequipping && <ConfirmDialog
        title="Tháo vật phẩm đang trang bị?"
        description="Trang cá nhân sẽ dùng giao diện mặc định cho mục này. Vật phẩm vẫn ở trong kho của bạn."
        confirmLabel="Tháo vật phẩm"
        tone="warning"
        pending={change.isPending}
        error={change.isError ? errorMessage(change.error) : undefined}
        onConfirm={() => change.mutate({ action: "unequip", id: unequipping.cosmetic_id })}
        onClose={() => { change.reset(); setUnequipping(undefined); }}
      />}
    </>
  );
}

export function CosmeticsCollection() {
  const [params] = useSearchParams();
  const inventory = params.get("view") === "inventory";
  return (
    <>
      <TabBar variant="segmented" ariaLabel="Cửa hàng và tủ đồ" activeId={inventory ? "inventory" : "shop"} tabs={[
        { id: "shop", label: "Cửa hàng", to: "/rewards?tab=shop" },
        { id: "inventory", label: "Tủ đồ", to: "/rewards?tab=shop&view=inventory" },
      ]} />
      <CosmeticCatalog key={String(inventory)} inventory={inventory} />
    </>
  );
}
