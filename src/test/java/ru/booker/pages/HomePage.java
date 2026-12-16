package ru.booker.pages;

import com.codeborne.selenide.Selenide;
import ru.booker.components.ContactForm;
import ru.booker.components.RoomCard;

import static com.codeborne.selenide.CollectionCondition.sizeGreaterThan;
import static com.codeborne.selenide.Condition.*;
import static com.codeborne.selenide.Selenide.*;

public final class HomePage {
    public HomePage open() {
        Selenide.open("/");
        $(".hero h1").shouldBe(visible).shouldHave(text("Welcome to"));
        return this;
    }

    public HomePage shouldShowRooms() {
        $("#rooms h2").shouldHave(exactText("Our Rooms"));
        $$("#rooms .room-card").shouldHave(sizeGreaterThan(0));
        // Проверяем каждую карточку, не привязываясь к изменяемому количеству номеров.
        for (var room : $$("#rooms .room-card").asFixedIterable()) {
            new RoomCard(room).shouldHaveDetails();
        }
        return this;
    }

    public RoomCard firstRoom() {
        $$("#rooms .room-card").shouldHave(sizeGreaterThan(0));
        return new RoomCard($("#rooms .room-card").scrollIntoView(true));
    }

    public ContactForm contactForm() {
        return new ContactForm($("#contact").scrollIntoView(true).shouldBe(visible));
    }
}
