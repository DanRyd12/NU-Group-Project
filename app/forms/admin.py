from flask_wtf import FlaskForm
from wtforms import PasswordField, StringField, TextAreaField, FieldList, FormField, SelectField, Form, BooleanField
from wtforms.validators import DataRequired, Length, Optional


class LoginForm(FlaskForm):
    username = StringField("Username", validators=[DataRequired(), Length(max=64)])
    password = PasswordField("Password", validators=[DataRequired(), Length(max=256)])
class OptionForm(Form):
    text = TextAreaField("Text", validators=[DataRequired(), Length(max=1000)])
    score = SelectField(choices=[(3, "3"), (1, "1"), (0, "0")], coerce=int)
    feedback = TextAreaField("Feedback", validators=[DataRequired(), Length(max=1000)])
class ScenarioForm(FlaskForm):
    question = TextAreaField("Question", validators=[DataRequired(), Length(max=1000)])
    context = TextAreaField("Context", validators=[Optional(), Length(max=1000)])
    options = FieldList(FormField(OptionForm), min_entries=3, max_entries=3)
    is_active = BooleanField("Scenario in use?", default=True)

