"use client";

import { useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { MacrosDonut } from "@/components/ui/macros-donut";

export type Macros = {
  protein: number;
  carbs: number;
  fat: number;
  calories: number;
};

export type FoodOption = {
  id: string;
  name: string;
  caloriesPer100g: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

export type EquivalenceItemView = {
  id: string;
  foodId: string | null;
  foodName: string;
  amountGrams: number | null;
  amountUnits: number | null;
  unitLabel: string | null;
  macros: Macros;
};

export type EquivalenceGroupView = {
  id: string;
  name: string;
  mealType: string | null;
  items: EquivalenceItemView[];
  macros: Macros;
};

type ServerAction = (formData: FormData) => void | Promise<void>;

const MEAL_TYPES = [
  { value: "desayuno", label: "Desayuno" },
  { value: "almuerzo", label: "Almuerzo" },
  { value: "cena", label: "Cena" },
  { value: "merienda", label: "Merienda" },
] as const;

const MEAL_LABEL: Record<string, string> = {
  desayuno: "Desayuno",
  almuerzo: "Almuerzo",
  cena: "Cena",
  merienda: "Merienda",
};

function MealTypeSelect({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue?: string | null;
}) {
  return (
    <Select name={name} defaultValue={defaultValue ?? ""}>
      <option value="">Sin comida asociada</option>
      {MEAL_TYPES.map((m) => (
        <option key={m.value} value={m.value}>
          {m.label}
        </option>
      ))}
    </Select>
  );
}

function formatAmount(item: EquivalenceItemView): string {
  const parts: string[] = [];
  if (item.amountGrams !== null) {
    parts.push(`${item.amountGrams} g`);
  }
  if (item.amountUnits !== null) {
    const label = item.unitLabel ?? "unidades";
    parts.push(`${item.amountUnits} ${label}`);
  } else if (item.amountGrams === null && item.unitLabel) {
    parts.push(item.unitLabel);
  }
  return parts.length > 0 ? parts.join(" · ") : "—";
}

export function EquivalenceGroupsManager({
  groups,
  foods,
  createGroupAction,
  renameGroupAction,
  deleteGroupAction,
  addItemAction,
  removeItemAction,
  reorderItemAction,
}: {
  groups: EquivalenceGroupView[];
  foods: FoodOption[];
  createGroupAction: ServerAction;
  renameGroupAction: ServerAction;
  deleteGroupAction: ServerAction;
  addItemAction: ServerAction;
  removeItemAction: ServerAction;
  reorderItemAction: ServerAction;
}) {
  return (
    <div className="space-y-6">
      <CreateGroupForm action={createGroupAction} />

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface-soft p-12 text-center">
          <p className="font-display-sans text-base font-semibold text-ink">
            Aún no tienes grupos de equivalencia
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Crea uno arriba para empezar a agrupar alimentos intercambiables.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => (
            <GroupCard
              key={group.id}
              group={group}
              foods={foods}
              renameGroupAction={renameGroupAction}
              deleteGroupAction={deleteGroupAction}
              addItemAction={addItemAction}
              removeItemAction={removeItemAction}
              reorderItemAction={reorderItemAction}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CreateGroupForm({ action }: { action: ServerAction }) {
  return (
    <form
      action={action}
      className="rounded-xl border border-border bg-surface p-5"
    >
      <h2 className="font-display-sans text-base font-semibold text-ink">
        Crear grupo
      </h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_220px_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="new-group-name">Nombre</Label>
          <Input
            id="new-group-name"
            name="name"
            placeholder="Ej. Proteína desayuno"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-group-meal">Comida (opcional)</Label>
          <MealTypeSelect name="meal_type" />
        </div>
        <Button type="submit" variant="primary">
          <Plus aria-hidden="true" />
          Crear grupo
        </Button>
      </div>
    </form>
  );
}

function GroupCard({
  group,
  foods,
  renameGroupAction,
  deleteGroupAction,
  addItemAction,
  removeItemAction,
  reorderItemAction,
}: {
  group: EquivalenceGroupView;
  foods: FoodOption[];
  renameGroupAction: ServerAction;
  deleteGroupAction: ServerAction;
  addItemAction: ServerAction;
  removeItemAction: ServerAction;
  reorderItemAction: ServerAction;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          {editing ? (
            <form
              action={renameGroupAction}
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
            >
              <input type="hidden" name="id" value={group.id} />
              <div className="flex-1 space-y-1.5">
                <Label htmlFor={`rename-${group.id}`}>Nombre</Label>
                <Input
                  id={`rename-${group.id}`}
                  name="name"
                  defaultValue={group.name}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`rename-meal-${group.id}`}>Comida</Label>
                <MealTypeSelect
                  name="meal_type"
                  defaultValue={group.mealType}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="primary" size="sm">
                  Guardar
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditing(false)}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-display-sans text-lg font-semibold tracking-tight text-ink">
                  {group.name}
                </h3>
                {group.mealType ? (
                  <span className="mt-1 inline-block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-faint">
                    {MEAL_LABEL[group.mealType] ?? group.mealType}
                  </span>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Editar grupo"
                  onClick={() => setEditing(true)}
                >
                  <Pencil aria-hidden="true" />
                </Button>
                <DeleteGroupButton
                  groupId={group.id}
                  groupName={group.name}
                  action={deleteGroupAction}
                />
              </div>
            </div>
          )}

          {/* Lista de alimentos equivalentes */}
          <ul className="mt-4 space-y-2">
            {group.items.length === 0 ? (
              <li className="rounded-lg border border-dashed border-border bg-surface-soft px-3 py-3 text-sm text-ink-muted">
                Aún no hay alimentos en este grupo.
              </li>
            ) : (
              group.items.map((item, index) => (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-surface-soft px-3 py-2"
                >
                  <div className="flex flex-col">
                    <ReorderButton
                      itemId={item.id}
                      direction="up"
                      disabled={index === 0}
                      action={reorderItemAction}
                    />
                    <ReorderButton
                      itemId={item.id}
                      direction="down"
                      disabled={index === group.items.length - 1}
                      action={reorderItemAction}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {item.foodName}
                    </p>
                    <p className="font-mono text-[11px] text-ink-muted">
                      {formatAmount(item)}
                      {item.macros.calories > 0 ? (
                        <span className="ml-2 text-ink-faint">
                          {Math.round(item.macros.calories)} kcal · P
                          {Math.round(item.macros.protein)} C
                          {Math.round(item.macros.carbs)} G
                          {Math.round(item.macros.fat)}
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <form action={removeItemAction} className="inline">
                    <input type="hidden" name="id" value={item.id} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      aria-label="Quitar alimento"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </form>
                </li>
              ))
            )}
          </ul>

          <AddItemForm
            groupId={group.id}
            foods={foods}
            action={addItemAction}
          />
        </div>

        {/* Donut de macros del grupo */}
        <div className="shrink-0 lg:w-[160px]">
          <MacrosDonut
            protein={group.macros.protein}
            carbs={group.macros.carbs}
            fat={group.macros.fat}
            calories={group.macros.calories}
          />
        </div>
      </div>
    </div>
  );
}

function ReorderButton({
  itemId,
  direction,
  disabled,
  action,
}: {
  itemId: string;
  direction: "up" | "down";
  disabled: boolean;
  action: ServerAction;
}) {
  return (
    <form action={action} className="leading-none">
      <input type="hidden" name="id" value={itemId} />
      <input type="hidden" name="direction" value={direction} />
      <button
        type="submit"
        disabled={disabled}
        aria-label={direction === "up" ? "Subir" : "Bajar"}
        className="flex size-5 items-center justify-center rounded text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-30"
      >
        {direction === "up" ? (
          <ChevronUp className="size-4" aria-hidden="true" />
        ) : (
          <ChevronDown className="size-4" aria-hidden="true" />
        )}
      </button>
    </form>
  );
}

function AddItemForm({
  groupId,
  foods,
  action,
}: {
  groupId: string;
  foods: FoodOption[];
  action: ServerAction;
}) {
  return (
    <form
      action={action}
      className="mt-4 grid grid-cols-1 gap-2 border-t border-border pt-4 sm:grid-cols-[1fr_90px_90px_1fr_auto] sm:items-end"
    >
      <input type="hidden" name="group_id" value={groupId} />
      <div className="space-y-1.5">
        <Label htmlFor={`food-${groupId}`}>Alimento</Label>
        <Select id={`food-${groupId}`} name="food_id" required defaultValue="">
          <option value="" disabled>
            Selecciona…
          </option>
          {foods.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`grams-${groupId}`}>Gramos</Label>
        <Input
          id={`grams-${groupId}`}
          name="amount_grams"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          placeholder="100"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`units-${groupId}`}>Medida</Label>
        <Input
          id={`units-${groupId}`}
          name="amount_units"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          placeholder="2"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`label-${groupId}`}>Unidad</Label>
        <Input
          id={`label-${groupId}`}
          name="unit_label"
          placeholder="tajadas, unidades…"
        />
      </div>
      <Button type="submit" variant="secondary">
        <Plus aria-hidden="true" />
        Agregar
      </Button>
    </form>
  );
}

function DeleteGroupButton({
  groupId,
  groupName,
  action,
}: {
  groupId: string;
  groupName: string;
  action: ServerAction;
}) {
  const confirm = useConfirm();
  // Guard: el primer submit se intercepta para pedir confirmación; tras un OK
  // marcamos el flag y re-disparamos requestSubmit(), que ya pasa de largo.
  const confirmedRef = useRef(false);

  const confirmDelete = (e: React.FormEvent<HTMLFormElement>) => {
    if (confirmedRef.current) {
      confirmedRef.current = false;
      return;
    }
    e.preventDefault();
    const form = e.currentTarget;
    void confirm({
      title: `¿Eliminar el grupo «${groupName}»?`,
      description:
        "Se eliminarán también todos sus alimentos. Esta acción no se puede deshacer.",
      confirmLabel: "Eliminar",
      variant: "danger",
    }).then((ok) => {
      if (ok) {
        confirmedRef.current = true;
        form.requestSubmit();
      }
    });
  };

  return (
    <form action={action} onSubmit={confirmDelete} className="inline">
      <input type="hidden" name="id" value={groupId} />
      <Tooltip content="Eliminar grupo">
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          aria-label="Eliminar grupo"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </Tooltip>
    </form>
  );
}
