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
    action?: (
      toast: ToastItem,
    ) => { readonly label: string; readonly icon: IconData; readonly message: M } | undefined;
  },
) =>
  ToastProvider(h, {
    props: { swipeDirections: ["left", "right"] },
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
              ),
              p
                .content({ element: h.div, toast })
                .children(
                  toast.title && p.title({ element: h.strong, toast }).children(toast.title),
                  toast.description &&
                    p
                      .description({ element: h.p.attr("data-swipe-ignore", ""), toast })
                      .children(toast.description),
                ),
              action &&
                p
                  .action({
                    element: h.button
                      .attr("aria-label", action.label)
                      .attr("title", action.label)
                      .on("click", action.message),
                    toast,
                  })
                  .children(Icon(h, action.icon)),
              p
                .close({ element: h.button.attr("aria-label", config.closeLabel), toast })
                .children(Icon(h, Cancel01Icon)),
            );
          }),
        ),
      ),
  });
