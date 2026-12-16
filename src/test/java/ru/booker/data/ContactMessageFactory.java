package ru.booker.data;

import java.util.UUID;

/** Factory: готовые наборы данных для разных бизнес-сценариев. */
public final class ContactMessageFactory {
    private ContactMessageFactory() {
    }

    public static ContactMessage validMessage() {
        return new ContactMessage("Alex Tester", "alex@example.com", "79991234567",
                "Stay enquiry " + UUID.randomUUID().toString().substring(0, 8),
                "Hello! Could you please tell me whether breakfast is included in the room price?");
    }

    public static ContactMessage withInvalidEmail() {
        ContactMessage valid = validMessage();
        return new ContactMessage(valid.name(), "invalid-email", valid.phone(), valid.subject(), valid.message());
    }
}
