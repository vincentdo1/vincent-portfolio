import type { Answer, Left } from "./resnet.ts";

const asked = new Map<Left, Promise<Answer | null>>();

/**
 * What the ResNet plays with this many moves left, or null if it can't say.
 * An answer is kept for the visit. After a failure, the next call asks again.
 */
export function askResnet(left: Left): Promise<Answer | null> {
  let answer = asked.get(left);
  if (!answer) {
    answer = fetch(`/api/chess?left=${left}`)
      .then((res) => (res.status === 200 ? res.json() : null))
      .catch(() => null);
    asked.set(left, answer);
    void answer.then((found) => {
      if (!found) asked.delete(left);
    });
  }
  return answer;
}
