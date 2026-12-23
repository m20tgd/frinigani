import { RulesChat } from "../../components/rules-chat/rules-chat.component";
import { useEffect } from "react";

const BoardGameBuddy = () => {
  useEffect(() => {
    document.title = "Board Game Buddy";
  }, []);

  return (
    <div className="container col-lg-6 d-flex flex-column h-100">
      <h1 className="my-3">Board Game Buddy</h1>
      <RulesChat />
    </div>
  );
};

export default BoardGameBuddy;
