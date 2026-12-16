package ru.booker.components;

import com.codeborne.selenide.SelenideElement;
import ru.booker.pages.ReservationPage;

import static com.codeborne.selenide.Condition.*;

/** Page Element: карточка номера, все селекторы ограничены её корнем. */
public final class RoomCard {
    private final SelenideElement root;

    public RoomCard(SelenideElement root) {
        this.root = root;
    }

    public RoomCard shouldHaveDetails() {
        root.shouldBe(visible);
        root.$("h5").shouldBe(visible).shouldNotBe(empty);
        root.$("img").shouldHave(attribute("src"));
        root.shouldHave(text("per night"));
        root.$("a[href^='/reservation/']").shouldBe(visible);
        return this;
    }

    public ReservationPage book() {
        root.$("a[href^='/reservation/']").scrollIntoView("{block: 'center', behavior: 'instant'}").click();
        return new ReservationPage().shouldBeOpened();
    }
}
