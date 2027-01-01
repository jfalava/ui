import AlertCircleIcon from "@hugeicons/core-free-icons/AlertCircleIcon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon";
import { Data, Match } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { ToastProvider } from "effect/ui/kit";
import type { ToastItem, ToastRequest } from "effect/ui/kit";

import { Icon } from "./parts.ts";
import type { IconData } from "./parts.ts";

export const Toast = Data.taggedEnum<ToastRequest>();

/**
 * Wrap the app once. Descendants send requests directly to Effect's ToastProvider.
 *
 * Parts: `.ui-toast-host` (around the app), the viewport `.ui-toasts` (a popover in the top
 * layer), and per toast `.ui-toast` (the kit's `data-type`, `data-limited`, `data-swiping`,
 * `data-starting-style`, `data-ending-style`), `.ui-toast-icon`, `.ui-toast-content`,
 * `strong.ui-toast-title`, `p.ui-toast-description`, `button.ui-toast-action` and
 * `button.ui-toast-close`. `layout.css` places the viewport and hides limited toasts.
 *
 * `action` gives a toast an icon button beside its close button, picked by its id or type;
 * `label` is the button's name and tooltip. The button's message goes to the component that
 * calls `Toasts`, and the button leaves the toast open: close it from a component below, which
 * can send to the provider.
 */
export const Toasts = <M, R>(
  h: Html.H<M>,
  config: {
    children: View.Input<M, R>;
    label: string;
    closeLabel: string;
    onDismiss?: (id: string) => M | undefined;
    action?: (
      toast: ToastItem,
    ) => { readonly label: string; readonly icon: IconData; readonly message: M } | undefined;
  },
) =>
  ToastProvider(h, {
    props: { swipeDirections: ["left", "right"] },
    onEmit: { Dismissed: ({ id }) => config.onDismiss?.(id) },
    view: (p) =>
      h.div.class("ui-toast-host").children(
        config.children,
        p.viewport(h.div.class("ui-toasts").attr("aria-label", config.label)).children(
          p.toasts.map((toast) => {
            const action = config.action?.(toast);
            return p.root({ element: h.div.class("ui-toast"), toast }).children(
              Icon(
                h,
                Match.value(toast.type).pipe(
                  Match.when("success", () => CheckmarkCircle02Icon),
                  Match.when("error", () => AlertCircleIcon),
                  Match.orElse(() => InformationCircleIcon),
                ),
                "ui-toast-icon",
              ),
              p.content({ element: h.div.class("ui-toast-content"), toast }).children(
                toast.title &&
                  p
                    .title({ element: h.strong.class("ui-toast-title"), toast })
                    .children(toast.title),
                toast.description &&
                  p
                    .description({
                      element: h.p.class("ui-toast-description").attr("data-swipe-ignore", ""),
                      toast,
                    })
                    .children(toast.description),
              ),
              action &&
                p
                  .action({
                    element: h.button
                      .class("ui-toast-action")
                      .attr("aria-label", action.label)
                      .attr("title", action.label)
                      .on("click", action.message),
                    toast,
                  })
                  .children(Icon(h, action.icon)),
              p
                .close({
                  element: h.button.class("ui-toast-close").attr("aria-label", config.closeLabel),
                  toast,
                })
                .children(Icon(h, Cancel01Icon)),
            );
          }),
        ),
      ),
  });
