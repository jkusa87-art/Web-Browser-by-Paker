//! Ten sam silnik adblock-rust co w ../src/lib.rs, ale jako WebAssembly: nie zależy od wersji Windows, więc działa też w wydaniu na starsze systemy.
//! Dane wchodzą i wychodzą przez pamięć modułu: liczba pól, a potem każde pole jako długość (u32 LE) i bajty.
use adblock::lists::{FilterSet, ParseOptions};
use adblock::request::Request;
use adblock::resources::{PermissionMask, Resource};
use adblock::Engine;
use std::cell::RefCell;
use std::collections::HashSet;

thread_local! { static ENGINES: RefCell<Vec<Engine>> = const { RefCell::new(Vec::new()) }; static OUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) }; }

#[no_mangle]
pub extern "C" fn alloc(n: usize) -> *mut u8 { Box::into_raw(vec![0u8; n].into_boxed_slice()) as *mut u8 }
#[no_mangle]
pub extern "C" fn out() -> *const u8 { OUT.with(|o| o.borrow().as_ptr()) }

fn fields(b: &[u8]) -> Vec<&[u8]> {
    let mut v = Vec::new(); let mut i = 0;
    while i + 4 <= b.len() { let n = u32::from_le_bytes([b[i], b[i + 1], b[i + 2], b[i + 3]]) as usize; i += 4; v.push(&b[i..i + n]); i += n; }
    v
}
fn text(b: &[u8]) -> String { String::from_utf8_lossy(b).into_owned() }
fn keep(e: Engine) -> Vec<u8> { ENGINES.with(|x| { let mut x = x.borrow_mut(); x.push(e); (x.len() - 1).to_string().into_bytes() }) }

/// Zwraca długość wyniku (adres podaje out()) albo -1 przy błędzie; wtedy wynikiem jest pusty tekst.
///
/// # Safety
/// `p` musi pochodzić z alloc(n); pamięć jest tu zwalniana.
#[no_mangle]
pub unsafe extern "C" fn call(op: u32, engine: usize, p: *mut u8, n: usize) -> i32 {
    let input = Box::from_raw(std::ptr::slice_from_raw_parts_mut(p, n));
    let r = run(op, engine, &fields(&input)); let ok = r.is_some(); let r = r.unwrap_or_default(); let len = r.len() as i32;
    OUT.with(|o| *o.borrow_mut() = r); if ok { len } else { -1 }
}
fn run(op: u32, engine: usize, f: &[&[u8]]) -> Option<Vec<u8>> {
    match op {
        0 => { // lista, uprawnienia, lista, uprawnienia…
            let mut set = FilterSet::new(false);
            for c in f.chunks(2) { set.add_filter_list(text(c[0]), ParseOptions { permissions: PermissionMask::from_bits(c[1][0]), ..Default::default() }); }
            return Some(keep(Engine::new_with_filter_set(set)));
        }
        1 => { let mut e = Engine::new_with_filter_set(FilterSet::new(false)); e.deserialize(f[0]).ok()?; return Some(keep(e)); }
        _ => {}
    }
    ENGINES.with(|x| {
        let mut x = x.borrow_mut(); let e = x.get_mut(engine)?;
        let req = || Request::new(&text(f[0]), &text(f[1]), &text(f[2]), &text(f[3])).ok();
        let list = |i: usize| serde_json::from_slice::<Vec<String>>(f[i]).unwrap_or_default();
        Some(match op {
            2 => e.serialize(),
            3 => { e.use_resources(serde_json::from_slice::<Vec<Resource>>(f[0]).ok()?); Vec::new() }
            4 => match req() {
                None => b"{}".to_vec(),
                Some(r) => { let b = e.check_network_request(&r); serde_json::json!({ "block": b.should_block(), "important": b.important, "exception": b.exception.is_some(), "redirect": b.redirect, "url": b.rewritten_url }).to_string().into_bytes() }
            },
            5 => req().and_then(|r| e.get_csp_directives(&r)).unwrap_or_default().into_bytes(),
            6 => serde_json::to_vec(&e.url_cosmetic_resources(&text(f[0]))).ok()?,
            7 => serde_json::to_vec(&e.hidden_class_id_selectors(list(0), list(1), &list(2).into_iter().collect::<HashSet<_>>())).ok()?,
            8 => { *e = Engine::new_with_filter_set(FilterSet::new(false)); Vec::new() } // zwolnienie starego silnika po odświeżeniu list
            _ => return None,
        })
    })
}
