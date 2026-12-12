import AlertCircleIcon from "@hugeicons/core-free-icons/AlertCircleIcon";
import Cancel01Icon from "@hugeicons/core-free-icons/Cancel01Icon";
import CheckmarkCircle02Icon from "@hugeicons/core-free-icons/CheckmarkCircle02Icon";
import InformationCircleIcon from "@hugeicons/core-free-icons/InformationCircleIcon";
import { Data, Match } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";
import { ToastProvider } from "effect/ui/kit";
import type { ToastRequest } from "effect/ui/kit";

import { Icon } from "./parts.ts";

export const Toast = Data.taggedEnum<ToastRequest>();

/** Wrap the app once. Descendants send requests directly to Effect's ToastProvider. */
export const Toasts = <M, R>(
  h: Html.H<M>,
  config: {
    children: View.Input<M, R>;
    label: string;
    closeLabel: string;
  },
) =>
  ToastProvider(h, {
    props: { swipeDirections: ["left", "right"] },
    view: (p) =>
      h.div.class("ui-toast-host").children(
        config.children,
        p.viewport(h.div.class("ui-toasts").attr("aria-label", config.label)).children(
          p.toasts.map((toast) =>
            p.root({ element: h.div.class("ui-toast"), toast }).children(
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
              p
                .close({ element: h.button.attr("aria-label", config.closeLabel), toast })
                .children(Icon(h, Cancel01Icon)),
            ),
          ),
        ),
      ),
  });
