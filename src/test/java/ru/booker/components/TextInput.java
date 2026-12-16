package ru.booker.components;

import com.codeborne.selenide.SelenideElement;

import static com.codeborne.selenide.Condition.visible;

/** Wrapper: ввод значения с ожиданием доступности поля. */
public final class TextInput {
    private final SelenideElement element;

    public TextInput(SelenideElement element) {
        this.element = element;
    }

    public void fill(String value) {
        element.shouldBe(visible).setValue(value);
    }

    public void shouldBeVisible() {
        element.shouldBe(visible);
    }
}
