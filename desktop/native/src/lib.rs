//! Most między przeglądarką a silnikiem adblock-rust (MPL-2.0, https://github.com/brave/adblock-rust).
//! Wyniki wracają jako JSON; żadna funkcja nie łączy się z siecią.
use adblock::lists::{FilterSet, ParseOptions};
use adblock::request::Request;
use adblock::resources::{PermissionMask, Resource};
use adblock::Engine;
use neon::prelude::*;
use neon::types::buffer::TypedArray;
use std::cell::RefCell;
use std::collections::HashSet;

struct Shield(RefCell<Engine>);
impl Finalize for Shield {}
// Obiekt żyje i jest używany wyłącznie w głównym wątku programu.
unsafe impl Send for Shield {}
type Handled<'a> = Handle<'a, JsBox<Shield>>;

fn text(cx: &mut FunctionContext, i: i32) -> NeonResult<String> { Ok(cx.argument::<JsString>(i)?.value(cx)) }

/// build(["lista", ...], [uprawnienia, ...]) – uprawnienia 1 dostają tylko listy, którym wolno używać skryptów „trusted”.
fn build(mut cx: FunctionContext) -> JsResult<JsBox<Shield>> {
    let lists = cx.argument::<JsArray>(0)?.to_vec(&mut cx)?;
    let perms = cx.argument::<JsArray>(1)?.to_vec(&mut cx)?;
    let mut set = FilterSet::new(false);
    for (l, p) in lists.into_iter().zip(perms) {
        let l = l.downcast_or_throw::<JsString, _>(&mut cx)?.value(&mut cx);
        let p = p.downcast_or_throw::<JsNumber, _>(&mut cx)?.value(&mut cx) as u8;
        set.add_filter_list(l, ParseOptions { permissions: PermissionMask::from_bits(p), ..Default::default() });
    }
    Ok(cx.boxed(Shield(RefCell::new(Engine::new_with_filter_set(set)))))
}
fn load(mut cx: FunctionContext) -> JsResult<JsBox<Shield>> {
    let bytes = { let b = cx.argument::<JsBuffer>(0)?; b.as_slice(&cx).to_vec() };
    let mut e = Engine::new_with_filter_set(FilterSet::new(false));
    if e.deserialize(&bytes).is_err() { return cx.throw_error("stary format"); }
    Ok(cx.boxed(Shield(RefCell::new(e))))
}
fn save(mut cx: FunctionContext) -> JsResult<JsBuffer> {
    let s: Handled = cx.argument(0)?;
    let data = s.0.borrow().serialize();
    let mut b = cx.buffer(data.len())?;
    b.as_mut_slice(&mut cx).copy_from_slice(&data);
    Ok(b)
}
fn resources(mut cx: FunctionContext) -> JsResult<JsUndefined> {
    let s: Handled = cx.argument(0)?;
    let list = text(&mut cx, 1)?;
    match serde_json::from_str::<Vec<Resource>>(&list) {
        Ok(r) => s.0.borrow_mut().use_resources(r),
        Err(e) => return cx.throw_error(e.to_string()),
    }
    Ok(cx.undefined())
}
fn request(cx: &mut FunctionContext) -> NeonResult<Option<Request>> {
    let (u, s, t, m) = (text(cx, 1)?, text(cx, 2)?, text(cx, 3)?, text(cx, 4)?);
    Ok(Request::new(&u, &s, &t, &m).ok())
}
/// check(silnik, adres, strona, rodzaj, metoda) -> { block, important, exception, redirect, url }
fn check(mut cx: FunctionContext) -> JsResult<JsString> {
    let s: Handled = cx.argument(0)?;
    let out = match request(&mut cx)? {
        None => serde_json::json!({}),
        Some(r) => {
            let b = s.0.borrow().check_network_request(&r);
            serde_json::json!({ "block": b.should_block(), "important": b.important, "exception": b.exception.is_some(), "redirect": b.redirect, "url": b.rewritten_url })
        }
    };
    Ok(cx.string(out.to_string()))
}
fn csp(mut cx: FunctionContext) -> JsResult<JsString> {
    let s: Handled = cx.argument(0)?;
    let out = request(&mut cx)?.and_then(|r| s.0.borrow().get_csp_directives(&r)).unwrap_or_default();
    Ok(cx.string(out))
}
fn cosmetic(mut cx: FunctionContext) -> JsResult<JsString> {
    let s: Handled = cx.argument(0)?;
    let url = text(&mut cx, 1)?;
    let r = s.0.borrow().url_cosmetic_resources(&url);
    Ok(cx.string(serde_json::to_string(&r).unwrap_or_default()))
}
/// generic(silnik, klasy, identyfikatory, wyjątki) – wszystkie jako JSON
fn generic(mut cx: FunctionContext) -> JsResult<JsString> {
    let s: Handled = cx.argument(0)?;
    let get = |x: String| serde_json::from_str::<Vec<String>>(&x).unwrap_or_default();
    let (c, i, e) = (get(text(&mut cx, 1)?), get(text(&mut cx, 2)?), get(text(&mut cx, 3)?));
    let r = s.0.borrow().hidden_class_id_selectors(&c, &i, &e.into_iter().collect::<HashSet<_>>());
    Ok(cx.string(serde_json::to_string(&r).unwrap_or_default()))
}

#[neon::main]
fn main(mut cx: ModuleContext) -> NeonResult<()> {
    cx.export_function("build", build)?;
    cx.export_function("load", load)?;
    cx.export_function("save", save)?;
    cx.export_function("resources", resources)?;
    cx.export_function("check", check)?;
    cx.export_function("csp", csp)?;
    cx.export_function("cosmetic", cosmetic)?;
    cx.export_function("generic", generic)?;
    Ok(())
}
