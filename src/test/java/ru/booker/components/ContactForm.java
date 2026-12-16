package ru.booker.components;

import com.codeborne.selenide.SelenideElement;
import ru.booker.data.ContactMessage;

import static com.codeborne.selenide.Condition.*;

/** Page Element: форма обратной связи вместе с результатом отправки. */
public final class ContactForm {
    private final SelenideElement root;
    private final TextInput name;
    private final TextInput email;
    private final TextInput phone;
    private final TextInput subject;
    private final TextInput message;

    public ContactForm(SelenideElement root) {
        this.root = root;
        name = new TextInput(root.$("[data-testid='ContactName']"));
        email = new TextInput(root.$("[data-testid='ContactEmail']"));
        phone = new TextInput(root.$("[data-testid='ContactPhone']"));
        subject = new TextInput(root.$("[data-testid='ContactSubject']"));
        message = new TextInput(root.$("[data-testid='ContactDescription']"));
    }

    public ContactForm fill(ContactMessage data) {
        name.fill(data.name());
        email.fill(data.email());
        phone.fill(data.phone());
        subject.fill(data.subject());
        message.fill(data.message());
        return this;
    }

    public ContactForm submit() {
        root.$("button").scrollIntoView(true).shouldBe(enabled).click();
        return this;
    }

    public ContactForm shouldConfirm(ContactMessage data) {
        root.$("h3").shouldHave(exactText("Thanks for getting in touch " + data.name() + "!"));
        root.shouldHave(text(data.subject()));
        root.$("[data-testid='ContactName']").shouldNot(exist);
        return this;
    }

    public ContactForm shouldShowErrors(String... messages) {
        SelenideElement alert = root.$(".alert-danger").shouldBe(visible);
        for (String message : messages) {
            alert.shouldHave(text(message));
        }
        name.shouldBeVisible();
        root.shouldNotHave(text("Thanks for getting in touch"));
        return this;
    }
}
