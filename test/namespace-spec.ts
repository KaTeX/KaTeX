import Namespace from "../src/Namespace";

describe("Namespace prototype pollution", () => {
    it("ignores inherited builtins", () => {
        const builtins = Object.create({polluted: "inherited"}) as Record<string, string>;
        const namespace = new Namespace(builtins);

        expect(namespace.has("polluted")).toBe(false);
        expect(namespace.get("polluted")).toBeUndefined();
    });

    it("does not restore inherited current values", () => {
        const current = Object.create({polluted: "inherited"}) as Record<string, string>;
        const namespace = new Namespace({}, current);

        namespace.beginGroup();
        namespace.set("polluted", "local");
        expect(namespace.get("polluted")).toBe("local");
        namespace.endGroup();

        expect(namespace.has("polluted")).toBe(false);
        expect(namespace.get("polluted")).toBeUndefined();
        expect(Object.prototype.hasOwnProperty.call(current, "polluted"))
            .toBe(false);
    });
});
